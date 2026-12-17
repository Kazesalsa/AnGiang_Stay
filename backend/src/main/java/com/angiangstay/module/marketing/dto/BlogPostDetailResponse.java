package com.angiangstay.module.marketing.dto;

import com.angiangstay.common.enums.ApprovalStatus;
import com.angiangstay.common.enums.ZoneCode;
import com.angiangstay.module.homestay.entity.Homestay;
import com.angiangstay.module.marketing.entity.BlogPost;
import lombok.Builder;
import lombok.Data;

import java.math.BigDecimal;
import java.util.Comparator;
import java.util.List;
import java.util.Map;

@Data
@Builder
public class BlogPostDetailResponse {

    private Long id;
    private String slug;
    private String title;
    private String metaDesc;
    private String content;
    private String authorName;
    private Integer viewCount;
    private List<TaggedHomestayItem> recommendedHomestays;

    @Data
    @Builder
    public static class TaggedHomestayItem {
        private Long id;
        private String name;
        private String slug;
        private ZoneCode zoneCode;
        private String zoneName;
        private BigDecimal avgRating;
        private Integer reviewCount;
        private BigDecimal minBasePrice;

        public static TaggedHomestayItem from(Homestay h, BigDecimal minBasePrice) {
            return TaggedHomestayItem.builder()
                    .id(h.getId())
                    .name(h.getName())
                    .slug(h.getSlug())
                    .zoneCode(h.getZone().getCode())
                    .zoneName(h.getZone().getName())
                    .avgRating(h.getAvgRating())
                    .reviewCount(h.getReviewCount())
                    .minBasePrice(minBasePrice)
                    .build();
        }
    }

    public static BlogPostDetailResponse from(
            BlogPost post,
            boolean approvedHomestaysOnly,
            Map<Long, BigDecimal> minPriceByHomestayId
    ) {
        List<TaggedHomestayItem> tagged = post.getRecommendedHomestays().stream()
                .filter(h -> !approvedHomestaysOnly || h.getApprovalStatus() == ApprovalStatus.APPROVED)
                .sorted(Comparator.comparing(Homestay::getAvgRating).reversed().thenComparing(Homestay::getId))
                .map(h -> TaggedHomestayItem.from(
                        h,
                        minPriceByHomestayId != null ? minPriceByHomestayId.get(h.getId()) : null
                ))
                .toList();

        return BlogPostDetailResponse.builder()
                .id(post.getId())
                .slug(post.getSlug())
                .title(post.getTitle())
                .metaDesc(post.getMetaDesc())
                .content(post.getContent())
                .authorName(post.getAuthor().getFullName())
                .viewCount(post.getViewCount())
                .recommendedHomestays(tagged)
                .build();
    }
}
