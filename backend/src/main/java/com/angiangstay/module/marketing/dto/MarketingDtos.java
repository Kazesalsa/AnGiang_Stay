package com.angiangstay.module.marketing.dto;

import com.angiangstay.common.enums.*;
import com.angiangstay.module.homestay.dto.HomestayDtos;
import com.angiangstay.module.homestay.entity.Homestay;
import com.angiangstay.module.marketing.entity.*;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.*;

public interface MarketingDtos {
    record VoucherRequest(
        @NotBlank(message = "Mã Voucher không được để trống")
        @Size(max = 40, message = "Mã Voucher tối đa 40 ký tự")
        String code,
        @NotNull(message = "Loại giảm giá (PERCENT/FIXED) không được để trống") DiscountType discountType,
        @NotNull(message = "Giá trị giảm không được để trống")
        @DecimalMin(value = "0.01", message = "Giá trị giảm phải lớn hơn 0")
        BigDecimal discountValue,
        @DecimalMin(value = "0", message = "Giá trị đơn tối thiểu không được âm") BigDecimal minOrder,
        @NotNull(message = "Giới hạn lượt sử dụng không được để trống")
        @Min(value = 1, message = "Giới hạn lượt sử dụng tối thiểu là 1")
        Integer usageLimit,
        @NotNull(message = "Thời điểm bắt đầu hiệu lực không được để trống") LocalDateTime validFrom,
        @NotNull(message = "Thời điểm kết thúc hiệu lực không được để trống") LocalDateTime validTo
    ) {}

    record VoucherResponse(
        Long id,
        String code,
        DiscountType discountType,
        BigDecimal discountValue,
        BigDecimal minOrder,
        Integer usageLimit,
        Integer usedCount,
        Integer remainingQuota,
        LocalDateTime validFrom,
        LocalDateTime validTo,
        boolean active
    ) {
        public static VoucherResponse from(Voucher v, LocalDateTime now) {
            int remaining = Math.max(0, v.getUsageLimit() - v.getUsedCount());
            boolean active = !now.isBefore(v.getValidFrom()) && !now.isAfter(v.getValidTo()) && remaining > 0;
            return new VoucherResponse(
                v.getId(),
                v.getCode(),
                v.getDiscountType(),
                v.getDiscountValue(),
                v.getMinOrder(),
                v.getUsageLimit(),
                v.getUsedCount(),
                remaining,
                v.getValidFrom(),
                v.getValidTo(),
                active
            );
        }
    }

    record BlogPostRequest(
        @NotBlank(message = "Tiêu đề bài viết không được để trống")
        @Size(max = 200, message = "Tiêu đề tối đa 200 ký tự")
        String title,
        @Size(max = 180, message = "Slug tối đa 180 ký tự") String slug,
        @NotBlank(message = "Mô tả SEO (metaDesc) không được để trống")
        @Size(max = 300, message = "Mô tả SEO tối đa 300 ký tự")
        String metaDesc,
        @NotBlank(message = "Nội dung bài viết không được để trống")
        @Size(max = 50000, message = "Nội dung bài viết tối đa 50000 ký tự")
        String content,
        @Size(max = 2048, message = "URL ảnh bìa tối đa 2048 ký tự")
        @Pattern(regexp = HomestayDtos.URL_RE, message = HomestayDtos.URL_MSG)
        String coverImageUrl,
        Boolean isPublished,
        @Size(max = 50, message = "Tối đa 50 homestay gợi ý") List<Long> recommendedHomestayIds
    ) {}

    record BlogPostDetailResponse(
        Long id,
        String slug,
        String title,
        String metaDesc,
        String content,
        String coverImageUrl,
        Boolean isPublished,
        LocalDateTime updatedAt,
        String authorName,
        Integer viewCount,
        List<TaggedHomestayItem> recommendedHomestays
    ) {
        public record TaggedHomestayItem(
            Long id,
            String name,
            String slug,
            ZoneCode zoneCode,
            String zoneName,
            BigDecimal avgRating,
            Integer reviewCount,
            BigDecimal minBasePrice
        ) {}

        public static BlogPostDetailResponse from(
            BlogPost p,
            boolean approvedOnly,
            Map<Long, BigDecimal> minPrices
        ) {
            List<TaggedHomestayItem> tagged = p
                .getRecommendedHomestays()
                .stream()
                .filter(h -> !approvedOnly || h.getApprovalStatus() == ApprovalStatus.APPROVED)
                .sorted(
                    Comparator.comparing(Homestay::getAvgRating).reversed().thenComparing(Homestay::getId)
                )
                .map(h ->
                    new TaggedHomestayItem(
                        h.getId(),
                        h.getName(),
                        h.getSlug(),
                        h.getZone().getCode(),
                        h.getZone().getName(),
                        h.getAvgRating(),
                        h.getReviewCount(),
                        minPrices.get(h.getId())
                    )
                )
                .toList();
            return new BlogPostDetailResponse(
                p.getId(),
                p.getSlug(),
                p.getTitle(),
                p.getMetaDesc(),
                p.getContent(),
                p.getCoverImageUrl(),
                Boolean.TRUE.equals(p.getIsPublished()),
                p.getUpdatedAt(),
                p.getAuthor().getFullName(),
                p.getViewCount(),
                tagged
            );
        }
    }
}
