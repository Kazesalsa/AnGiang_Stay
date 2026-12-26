package com.angiangstay.module.contract.service;

import com.angiangstay.common.enums.BookingStatus;
import com.angiangstay.common.exception.BusinessException;
import com.angiangstay.common.exception.ResourceNotFoundException;
import com.angiangstay.common.security.CustomUserDetails;
import com.angiangstay.common.security.OwnershipChecker;
import com.angiangstay.module.booking.entity.Booking;
import com.angiangstay.module.booking.repository.BookingRepository;
import com.angiangstay.module.contract.entity.Contract;
import com.angiangstay.module.contract.repository.ContractRepository;
import com.angiangstay.module.pricing.service.DynamicPricingService;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.HexFormat;
import java.util.UUID;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import lombok.Builder;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class ContractService {

    private final ContractRepository contractRepository;
    private final BookingRepository bookingRepository;
    private final OwnershipChecker ownershipChecker;

    @Value("${app.contract.signing-secret:}")
    private String contractSigningSecret;

    @Value("${app.jwt.secret}")
    private String jwtSecretFallback;

    @Builder
    public record ContractResponse(
        Long id,
        Long bookingId,
        String bookingCode,
        String contractCode,
        String payloadHash,
        String digitalSignature,
        String qrVerifyToken,
        LocalDateTime signedAt
    ) {
        public static ContractResponse from(Contract c) {
            return ContractResponse.builder()
                .id(c.getId())
                .bookingId(c.getBooking().getId())
                .bookingCode(c.getBooking().getBookingCode())
                .contractCode(c.getContractCode())
                .payloadHash(c.getPayloadHash())
                .digitalSignature(c.getDigitalSignature())
                .qrVerifyToken(c.getQrVerifyToken())
                .signedAt(c.getSignedAt())
                .build();
        }
    }

    @Builder
    public record ContractVerifyResponse(
        boolean valid,
        String message,
        String contractCode,
        String bookingCode,
        String homestayName,
        String roomTypeName,
        String roomCode,
        String maskedCustomerName,
        LocalDate checkIn,
        LocalDate checkOut,
        BigDecimal totalAmount,
        BookingStatus bookingStatus,
        LocalDateTime signedAt,
        String payloadHash,
        String digitalSignaturePrefix
    ) {}

    @Transactional
    public Contract issueContractForBooking(Booking b) {
        return contractRepository
            .findByBooking_Id(b.getId())
            .orElseGet(() -> {
                String payload = canonicalPayload(b);
                String hash = sha256Hex(payload);
                String sig = hmacSha256Hex(payload, signingSecret());
                String code = "CTR-" + b.getBookingCode();
                if (code.length() > 40) code = code.substring(0, 40);
                return contractRepository.save(
                    Contract.builder()
                        .booking(b)
                        .contractCode(code)
                        .payloadHash(hash)
                        .digitalSignature(sig)
                        .qrVerifyToken(UUID.randomUUID().toString())
                        .signedAt(LocalDateTime.now(DynamicPricingService.VN_ZONE))
                        .build()
                );
            });
    }

    @Transactional
    public ContractResponse getBookingContract(CustomUserDetails user, Long bookingId) {
        Booking b = bookingRepository
            .findById(bookingId)
            .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn đặt phòng id=" + bookingId));
        ownershipChecker.assertCanAccessBooking(user, b);
        if (b.getStatus() != BookingStatus.CONFIRMED && b.getStatus() != BookingStatus.COMPLETED) {
            throw new BusinessException(
                "CONTRACT_NOT_AVAILABLE",
                "Hợp đồng điện tử chỉ khả dụng sau khi đơn đã được xác nhận thanh toán"
            );
        }
        return ContractResponse.from(issueContractForBooking(b));
    }

    @Transactional(readOnly = true)
    public ContractVerifyResponse verifyByToken(String token) {
        if (token == null || token.isBlank() || token.length() > 100) {
            return ContractVerifyResponse.builder()
                .valid(false)
                .message("Mã xác thực hợp đồng không hợp lệ")
                .build();
        }
        Contract c = contractRepository.findByQrVerifyToken(token.trim()).orElse(null);
        if (c == null) {
            return ContractVerifyResponse.builder()
                .valid(false)
                .message("Không tìm thấy hợp đồng tương ứng với mã QR này")
                .build();
        }
        Booking b = c.getBooking();
        String payload = canonicalPayload(b);
        String expectedHash = sha256Hex(payload);
        String expectedSig = hmacSha256Hex(payload, signingSecret());
        boolean hashMatch = MessageDigest.isEqual(
            expectedHash.getBytes(StandardCharsets.UTF_8),
            c.getPayloadHash().getBytes(StandardCharsets.UTF_8)
        );
        boolean sigMatch = MessageDigest.isEqual(
            expectedSig.getBytes(StandardCharsets.UTF_8),
            c.getDigitalSignature().getBytes(StandardCharsets.UTF_8)
        );
        boolean valid = hashMatch && sigMatch;
        String sig = c.getDigitalSignature();
        return ContractVerifyResponse.builder()
            .valid(valid)
            .message(
                valid
                    ? "Hợp đồng hợp lệ — Đã xác thực toàn vẹn chữ ký số HMAC-SHA256"
                    : "Cảnh báo: Dữ liệu đơn hàng hoặc chữ ký số không khớp với bản gốc đã ký"
            )
            .contractCode(c.getContractCode())
            .bookingCode(b.getBookingCode())
            .homestayName(b.getHomestay().getName())
            .roomTypeName(b.getRoom().getRoomType().getName())
            .roomCode(b.getRoom().getRoomCode())
            .maskedCustomerName(maskName(b.getUser().getFullName()))
            .checkIn(b.getCheckIn())
            .checkOut(b.getCheckOut())
            .totalAmount(DynamicPricingService.roundVnd(b.getTotalAmount()))
            .bookingStatus(b.getStatus())
            .signedAt(c.getSignedAt())
            .payloadHash(c.getPayloadHash())
            .digitalSignaturePrefix(sig != null && sig.length() > 16 ? sig.substring(0, 16) + "..." : sig)
            .build();
    }

    private String signingSecret() {
        return contractSigningSecret != null && !contractSigningSecret.isBlank()
            ? contractSigningSecret
            : jwtSecretFallback + ":contract-hmac";
    }

    private static String canonicalPayload(Booking b) {
        return String.join(
            "|",
            b.getBookingCode(),
            b.getUser().getEmail(),
            b.getRoom().getRoomCode(),
            b.getCheckIn().toString(),
            b.getCheckOut().toString(),
            DynamicPricingService.roundVnd(b.getTotalAmount()).toPlainString()
        );
    }

    private static String sha256Hex(String input) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(md.digest(input.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception ex) {
            throw new IllegalStateException("Không thể tính SHA-256", ex);
        }
    }

    private static String hmacSha256Hex(String input, String secret) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            return HexFormat.of().formatHex(mac.doFinal(input.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception ex) {
            throw new IllegalStateException("Không thể ký HMAC-SHA256", ex);
        }
    }

    private static String maskName(String fullName) {
        if (fullName == null || fullName.isBlank()) return "***";
        String[] parts = fullName.trim().split("\\s+");
        if (parts.length == 1) return parts[0].charAt(0) + "***";
        StringBuilder sb = new StringBuilder(parts[0]);
        for (int i = 1; i < parts.length - 1; i++) sb.append(" ***");
        sb.append(" ").append(parts[parts.length - 1]);
        return sb.toString();
    }
}
