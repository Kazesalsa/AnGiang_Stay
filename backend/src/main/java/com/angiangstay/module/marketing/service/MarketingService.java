package com.angiangstay.module.marketing.service;

import com.angiangstay.common.enums.DiscountType;
import com.angiangstay.common.exception.BusinessException;
import com.angiangstay.common.exception.ResourceNotFoundException;
import com.angiangstay.common.response.PageResponse;
import com.angiangstay.common.security.CustomUserDetails;
import com.angiangstay.common.util.SlugUtil;
import com.angiangstay.module.auth.entity.User;
import com.angiangstay.module.auth.repository.UserRepository;
import com.angiangstay.module.homestay.entity.Homestay;
import com.angiangstay.module.homestay.entity.RoomType;
import com.angiangstay.module.homestay.repository.HomestayRepository;
import com.angiangstay.module.homestay.repository.RoomTypeRepository;
import com.angiangstay.module.marketing.dto.*;
import com.angiangstay.module.marketing.entity.BlogPost;
import com.angiangstay.module.marketing.entity.Voucher;
import com.angiangstay.module.marketing.repository.BlogPostRepository;
import com.angiangstay.module.marketing.repository.VoucherRepository;
import com.angiangstay.module.pricing.service.DynamicPricingService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.*;

@Service
@RequiredArgsConstructor
public class MarketingService {

    private final VoucherRepository voucherRepository;
    private final BlogPostRepository blogPostRepository;
    private final HomestayRepository homestayRepository;
    private final RoomTypeRepository roomTypeRepository;
    private final UserRepository userRepository;

    @Transactional(readOnly = true)
    public List<VoucherResponse> listActivePublicVouchers() {
        LocalDateTime nowVn = LocalDateTime.now(DynamicPricingService.VN_ZONE);
        return voucherRepository.findActiveVouchers(nowVn).stream()
                .map(v -> VoucherResponse.from(v, nowVn))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<VoucherResponse> listAllVouchers() {
        LocalDateTime nowVn = LocalDateTime.now(DynamicPricingService.VN_ZONE);
        return voucherRepository.findAll(Sort.by(Sort.Direction.DESC, "id")).stream()
                .map(v -> VoucherResponse.from(v, nowVn))
                .toList();
    }

    @Transactional
    public VoucherResponse createVoucher(VoucherRequest request) {
        validateVoucherRequest(request);
        String code = request.getCode().trim().toUpperCase(Locale.ROOT);
        if (voucherRepository.existsByCodeIgnoreCase(code)) {
            throw new BusinessException(HttpStatus.CONFLICT, "VOUCHER_CODE_EXISTS", "Mã Voucher " + code + " đã tồn tại");
        }

        Voucher saved = voucherRepository.save(Voucher.builder()
                .code(code)
                .discountType(request.getDiscountType())
                .discountValue(request.getDiscountValue())
                .minOrder(request.getMinOrder() != null ? request.getMinOrder() : BigDecimal.ZERO)
                .usageLimit(request.getUsageLimit())
                .usedCount(0)
                .validFrom(request.getValidFrom())
                .validTo(request.getValidTo())
                .build());
        return VoucherResponse.from(saved, LocalDateTime.now(DynamicPricingService.VN_ZONE));
    }

    @Transactional
    public VoucherResponse updateVoucher(Long id, VoucherRequest request) {
        validateVoucherRequest(request);
        Voucher voucher = voucherRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy Voucher id=" + id));

        String code = request.getCode().trim().toUpperCase(Locale.ROOT);
        if (!voucher.getCode().equalsIgnoreCase(code) && voucherRepository.existsByCodeIgnoreCase(code)) {
            throw new BusinessException(HttpStatus.CONFLICT, "VOUCHER_CODE_EXISTS", "Mã Voucher " + code + " đã tồn tại");
        }
        if (request.getUsageLimit() < voucher.getUsedCount()) {
            throw new BusinessException("INVALID_USAGE_LIMIT",
                    "Giới hạn lượt dùng mới không được nhỏ hơn số lượt đã sử dụng (" + voucher.getUsedCount() + ")");
        }

        voucher.setCode(code);
        voucher.setDiscountType(request.getDiscountType());
        voucher.setDiscountValue(request.getDiscountValue());
        voucher.setMinOrder(request.getMinOrder() != null ? request.getMinOrder() : BigDecimal.ZERO);
        voucher.setUsageLimit(request.getUsageLimit());
        voucher.setValidFrom(request.getValidFrom());
        voucher.setValidTo(request.getValidTo());

        return VoucherResponse.from(voucherRepository.save(voucher), LocalDateTime.now(DynamicPricingService.VN_ZONE));
    }

    @Transactional
    public void deleteVoucher(Long id) {
        Voucher voucher = voucherRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy Voucher id=" + id));
        if (voucher.getUsedCount() > 0) {
            throw new BusinessException(HttpStatus.CONFLICT, "VOUCHER_IN_USE", "Không thể xóa Voucher đã có lượt sử dụng");
        }
        voucherRepository.delete(voucher);
    }

    @Transactional(readOnly = true)
    public PageResponse<BlogPostDetailResponse> listPublicBlogPosts(String keyword, Pageable pageable) {
        Page<BlogPost> page = (keyword == null || keyword.isBlank())
                ? blogPostRepository.findAll(pageable)
                : blogPostRepository.searchPublicPosts(keyword.trim(), pageable);
        Set<Homestay> allTagged = new HashSet<>();
        page.getContent().forEach(p -> allTagged.addAll(p.getRecommendedHomestays()));
        Map<Long, BigDecimal> minPrices = buildMinPriceMap(allTagged);
        return PageResponse.from(page.map(p -> BlogPostDetailResponse.from(p, true, minPrices)));
    }

    @Transactional
    public BlogPostDetailResponse getPublicBlogPostBySlug(String slug) {
        BlogPost post = blogPostRepository.findWithDetailsBySlug(slug)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy bài viết slug=" + slug));
        post.setViewCount(post.getViewCount() + 1);
        BlogPost saved = blogPostRepository.save(post);
        return BlogPostDetailResponse.from(saved, true, buildMinPriceMap(saved.getRecommendedHomestays()));
    }

    @Transactional
    public BlogPostDetailResponse createBlogPost(CustomUserDetails currentUser, BlogPostRequest request) {
        User author = userRepository.findById(currentUser.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy tác giả"));

        String title = request.getTitle().trim();
        String slug = SlugUtil.resolveUniqueSlug(
                request.getSlug(), title, null, "cam-nang-an-giang", blogPostRepository::existsBySlug
        );

        BlogPost saved = blogPostRepository.save(BlogPost.builder()
                .author(author)
                .slug(slug)
                .title(title)
                .metaDesc(request.getMetaDesc().trim())
                .content(request.getContent().trim())
                .viewCount(0)
                .recommendedHomestays(resolveTaggedHomestays(request.getRecommendedHomestayIds()))
                .build());
        return BlogPostDetailResponse.from(saved, false, buildMinPriceMap(saved.getRecommendedHomestays()));
    }

    @Transactional
    public BlogPostDetailResponse updateBlogPost(Long id, BlogPostRequest request) {
        BlogPost post = blogPostRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy bài viết id=" + id));

        String title = request.getTitle().trim();
        post.setTitle(title);
        post.setSlug(SlugUtil.resolveUniqueSlug(
                request.getSlug(), title, post.getSlug(), "cam-nang-an-giang", blogPostRepository::existsBySlug
        ));
        post.setMetaDesc(request.getMetaDesc().trim());
        post.setContent(request.getContent().trim());
        if (request.getRecommendedHomestayIds() != null) {
            post.setRecommendedHomestays(resolveTaggedHomestays(request.getRecommendedHomestayIds()));
        }
        BlogPost saved = blogPostRepository.save(post);
        return BlogPostDetailResponse.from(saved, false, buildMinPriceMap(saved.getRecommendedHomestays()));
    }

    @Transactional
    public void deleteBlogPost(Long id) {
        if (!blogPostRepository.existsById(id)) {
            throw new ResourceNotFoundException("Không tìm thấy bài viết id=" + id);
        }
        blogPostRepository.deleteById(id);
    }

    private void validateVoucherRequest(VoucherRequest request) {
        if (!request.getValidTo().isAfter(request.getValidFrom())) {
            throw new BusinessException("INVALID_DATE_RANGE", "Thời điểm kết thúc phải sau thời điểm bắt đầu");
        }
        if (request.getDiscountType() == DiscountType.PERCENT
                && request.getDiscountValue().compareTo(new BigDecimal("100")) > 0) {
            throw new BusinessException("INVALID_DISCOUNT_VALUE", "Phần trăm giảm giá không được vượt quá 100%");
        }
    }

    private Set<Homestay> resolveTaggedHomestays(List<Long> homestayIds) {
        if (homestayIds == null || homestayIds.isEmpty()) {
            return new HashSet<>();
        }
        Set<Long> uniqueIds = new LinkedHashSet<>(homestayIds);
        List<Homestay> found = homestayRepository.findAllById(uniqueIds);
        if (found.size() != uniqueIds.size()) {
            throw new ResourceNotFoundException("Một hoặc nhiều Homestay gợi ý không tồn tại");
        }
        return new HashSet<>(found);
    }

    private Map<Long, BigDecimal> buildMinPriceMap(Collection<Homestay> homestays) {
        Map<Long, BigDecimal> result = new HashMap<>();
        if (homestays == null || homestays.isEmpty()) {
            return result;
        }
        for (Homestay h : homestays) {
            roomTypeRepository.findByHomestay_Id(h.getId()).stream()
                    .map(RoomType::getBasePrice)
                    .filter(Objects::nonNull)
                    .min(BigDecimal::compareTo)
                    .ifPresent(min -> result.put(h.getId(), min));
        }
        return result;
    }
}
