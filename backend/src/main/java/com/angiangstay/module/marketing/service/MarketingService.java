package com.angiangstay.module.marketing.service;

import com.angiangstay.common.enums.DiscountType;
import com.angiangstay.common.exception.BusinessException;
import com.angiangstay.common.exception.ResourceNotFoundException;
import com.angiangstay.common.response.PageResponse;
import com.angiangstay.common.security.CustomUserDetails;
import com.angiangstay.common.util.SlugUtil;
import com.angiangstay.module.auth.repository.UserRepository;
import com.angiangstay.module.homestay.entity.Homestay;
import com.angiangstay.module.homestay.entity.RoomType;
import com.angiangstay.module.homestay.repository.HomestayRepository;
import com.angiangstay.module.homestay.repository.RoomTypeRepository;
import com.angiangstay.module.marketing.dto.MarketingDtos.*;
import com.angiangstay.module.marketing.entity.BlogPost;
import com.angiangstay.module.marketing.entity.Voucher;
import com.angiangstay.module.marketing.repository.BlogPostRepository;
import com.angiangstay.module.marketing.repository.VoucherRepository;
import com.angiangstay.module.pricing.service.DynamicPricingService;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.*;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class MarketingService {

    private final VoucherRepository voucherRepository;
    private final BlogPostRepository blogPostRepository;
    private final HomestayRepository homestayRepository;
    private final RoomTypeRepository roomTypeRepository;
    private final UserRepository userRepository;

    private static LocalDateTime now() {
        return LocalDateTime.now(DynamicPricingService.VN_ZONE);
    }

    @Transactional(readOnly = true)
    public List<VoucherResponse> listActivePublicVouchers() {
        LocalDateTime now = now();
        return voucherRepository
            .findActiveVouchers(now)
            .stream()
            .map(v -> VoucherResponse.from(v, now))
            .toList();
    }

    @Transactional(readOnly = true)
    public List<VoucherResponse> listAllVouchers() {
        LocalDateTime now = now();
        return voucherRepository
            .findAll(Sort.by(Sort.Direction.DESC, "id"))
            .stream()
            .map(v -> VoucherResponse.from(v, now))
            .toList();
    }

    @Transactional
    public VoucherResponse createVoucher(VoucherRequest request) {
        return saveVoucher(new Voucher(), request);
    }

    @Transactional
    public VoucherResponse updateVoucher(Long id, VoucherRequest request) {
        return saveVoucher(findVoucher(id), request);
    }

    @Transactional
    public void deleteVoucher(Long id) {
        Voucher voucher = findVoucher(id);
        if (voucher.getUsedCount() > 0) {
            throw new BusinessException(
                HttpStatus.CONFLICT,
                "VOUCHER_IN_USE",
                "Không thể xóa Voucher đã có lượt sử dụng"
            );
        }
        voucherRepository.delete(voucher);
    }

    @Transactional(readOnly = true)
    public PageResponse<BlogPostDetailResponse> listPublicBlogPosts(String keyword, Pageable pageable) {
        String kw = keyword == null ? "" : keyword.trim();
        if (kw.length() > 100) {
            throw new BusinessException("INVALID_KEYWORD", "Từ khóa tối đa 100 ký tự");
        }
        Page<BlogPost> page = kw.isEmpty()
            ? blogPostRepository.findByIsPublishedTrue(pageable)
            : blogPostRepository.searchPublicPosts(kw, pageable);
        Set<Homestay> tagged = new HashSet<>();
        page.getContent().forEach(p -> tagged.addAll(p.getRecommendedHomestays()));
        Map<Long, BigDecimal> minPrices = minPrices(tagged);
        return PageResponse.from(page.map(p -> BlogPostDetailResponse.from(p, true, minPrices)));
    }

    @Transactional(readOnly = true)
    public PageResponse<BlogPostDetailResponse> listAdminBlogPosts(
        String keyword,
        Boolean published,
        Pageable pageable
    ) {
        String kw = keyword == null ? "" : keyword.trim();
        if (kw.length() > 100) {
            throw new BusinessException("INVALID_KEYWORD", "Từ khóa tối đa 100 ký tự");
        }
        List<Boolean> states = published != null ? List.of(published) : List.of(Boolean.TRUE, Boolean.FALSE);
        Page<BlogPost> page = blogPostRepository.searchAdminPosts(kw, states, pageable);
        Set<Homestay> tagged = new HashSet<>();
        page.getContent().forEach(p -> tagged.addAll(p.getRecommendedHomestays()));
        Map<Long, BigDecimal> minPrices = minPrices(tagged);
        return PageResponse.from(page.map(p -> BlogPostDetailResponse.from(p, false, minPrices)));
    }

    @Transactional(readOnly = true)
    public BlogPostDetailResponse getAdminBlogPostById(Long id) {
        BlogPost post = blogPostRepository
            .findWithDetailsById(id)
            .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy bài viết id=" + id));
        return toResponse(post, false);
    }

    @Transactional
    public BlogPostDetailResponse setBlogVisibility(Long id, boolean published) {
        BlogPost post = blogPostRepository
            .findWithDetailsById(id)
            .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy bài viết id=" + id));
        post.setIsPublished(published);
        post.setUpdatedAt(now());
        return toResponse(blogPostRepository.save(post), false);
    }

    @Transactional
    public BlogPostDetailResponse getPublicBlogPostBySlug(String slug) {
        BlogPost post = blogPostRepository
            .findWithDetailsBySlug(slug)
            .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy bài viết slug=" + slug));
        post.setViewCount(post.getViewCount() + 1);
        return toResponse(blogPostRepository.save(post), true);
    }

    @Transactional
    public BlogPostDetailResponse createBlogPost(CustomUserDetails currentUser, BlogPostRequest request) {
        return saveBlog(
            BlogPost.builder()
                .author(
                    userRepository
                        .findById(currentUser.getId())
                        .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy tác giả"))
                )
                .build(),
            request,
            null
        );
    }

    @Transactional
    public BlogPostDetailResponse updateBlogPost(Long id, BlogPostRequest request) {
        BlogPost post = blogPostRepository
            .findById(id)
            .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy bài viết id=" + id));
        return saveBlog(post, request, post.getSlug());
    }

    @Transactional
    public void deleteBlogPost(Long id) {
        if (!blogPostRepository.existsById(id)) {
            throw new ResourceNotFoundException("Không tìm thấy bài viết id=" + id);
        }
        blogPostRepository.deleteById(id);
    }

    private Voucher findVoucher(Long id) {
        return voucherRepository
            .findById(id)
            .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy Voucher id=" + id));
    }

    private VoucherResponse saveVoucher(Voucher v, VoucherRequest r) {
        if (!r.validTo().isAfter(r.validFrom())) {
            throw new BusinessException(
                "INVALID_DATE_RANGE",
                "Thời điểm kết thúc phải sau thời điểm bắt đầu"
            );
        }
        if (
            r.discountType() == DiscountType.PERCENT && r.discountValue().compareTo(new BigDecimal("15")) > 0
        ) {
            throw new BusinessException(
                "INVALID_DISCOUNT_VALUE",
                "Voucher phần trăm không được vượt quá trần 15% tiền phòng (hoa hồng sàn)"
            );
        }
        String code = r.code().trim().toUpperCase(Locale.ROOT);
        if (
            (v.getId() == null || !v.getCode().equalsIgnoreCase(code)) &&
            voucherRepository.existsByCodeIgnoreCase(code)
        ) {
            throw new BusinessException(
                HttpStatus.CONFLICT,
                "VOUCHER_CODE_EXISTS",
                "Mã Voucher " + code + " đã tồn tại"
            );
        }
        if (v.getId() != null && r.usageLimit() < v.getUsedCount()) {
            throw new BusinessException(
                "INVALID_USAGE_LIMIT",
                "Giới hạn lượt dùng mới không được nhỏ hơn số lượt đã sử dụng (" + v.getUsedCount() + ")"
            );
        }
        v.setCode(code);
        v.setDiscountType(r.discountType());
        v.setDiscountValue(r.discountValue());
        v.setMinOrder(r.minOrder() != null ? r.minOrder() : BigDecimal.ZERO);
        v.setUsageLimit(r.usageLimit());
        v.setValidFrom(r.validFrom());
        v.setValidTo(r.validTo());
        if (v.getUsedCount() == null) {
            v.setUsedCount(0);
        }
        return VoucherResponse.from(voucherRepository.save(v), now());
    }

    private BlogPostDetailResponse saveBlog(BlogPost post, BlogPostRequest r, String currentSlug) {
        String title = r.title().trim();
        post.setTitle(title);
        post.setSlug(
            SlugUtil.resolveUniqueSlug(
                r.slug(),
                title,
                currentSlug,
                "cam-nang-an-giang",
                blogPostRepository::existsBySlug
            )
        );
        post.setMetaDesc(r.metaDesc().trim());
        post.setContent(r.content().trim());
        if (r.coverImageUrl() != null) {
            String cover = r.coverImageUrl().trim();
            post.setCoverImageUrl(cover.isEmpty() ? null : cover);
        }
        if (r.isPublished() != null) {
            post.setIsPublished(r.isPublished());
        } else if (post.getIsPublished() == null) {
            post.setIsPublished(true);
        }
        post.setUpdatedAt(now());
        if (r.recommendedHomestayIds() != null || currentSlug == null) {
            post.setRecommendedHomestays(resolveHomestays(r.recommendedHomestayIds()));
        }
        return toResponse(blogPostRepository.save(post), false);
    }

    private BlogPostDetailResponse toResponse(BlogPost post, boolean approvedOnly) {
        return BlogPostDetailResponse.from(post, approvedOnly, minPrices(post.getRecommendedHomestays()));
    }

    private Set<Homestay> resolveHomestays(List<Long> ids) {
        if (ids == null || ids.isEmpty()) {
            return new HashSet<>();
        }
        Set<Long> unique = new LinkedHashSet<>(ids);
        List<Homestay> found = homestayRepository.findAllById(unique);
        if (found.size() != unique.size()) {
            throw new ResourceNotFoundException("Một hoặc nhiều Homestay gợi ý không tồn tại");
        }
        return new HashSet<>(found);
    }

    private Map<Long, BigDecimal> minPrices(Collection<Homestay> homestays) {
        Map<Long, BigDecimal> result = new HashMap<>();
        for (Homestay h : homestays) {
            roomTypeRepository
                .findByHomestay_Id(h.getId())
                .stream()
                .map(RoomType::getBasePrice)
                .filter(Objects::nonNull)
                .min(BigDecimal::compareTo)
                .ifPresent(min -> result.put(h.getId(), min));
        }
        return result;
    }
}
