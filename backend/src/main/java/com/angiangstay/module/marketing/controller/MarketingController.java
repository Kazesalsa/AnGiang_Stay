package com.angiangstay.module.marketing.controller;

import com.angiangstay.common.response.ApiResponse;
import com.angiangstay.common.response.PageResponse;
import com.angiangstay.common.security.CustomUserDetails;
import com.angiangstay.module.marketing.dto.MarketingDtos.*;
import com.angiangstay.module.marketing.service.MarketingService;
import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class MarketingController {

    private final MarketingService service;

    @GetMapping("/public/vouchers")
    public ApiResponse<List<VoucherResponse>> listActiveVouchers() {
        return ApiResponse.ok(service.listActivePublicVouchers());
    }

    @GetMapping("/public/blogs")
    public ApiResponse<PageResponse<BlogPostDetailResponse>> listBlogPosts(
        @RequestParam(required = false) String keyword,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "10") int size
    ) {
        var pageable = PageRequest.of(
            Math.max(0, page),
            Math.max(1, Math.min(size, 50)),
            Sort.by(Sort.Direction.DESC, "id")
        );
        return ApiResponse.ok(service.listPublicBlogPosts(keyword, pageable));
    }

    @GetMapping("/public/blogs/{slug}")
    public ApiResponse<BlogPostDetailResponse> getBlogPostBySlug(@PathVariable String slug) {
        return ApiResponse.ok(service.getPublicBlogPostBySlug(slug));
    }

    @GetMapping("/admin/vouchers")
    public ApiResponse<List<VoucherResponse>> listAllVouchers() {
        return ApiResponse.ok(service.listAllVouchers());
    }

    @PostMapping("/admin/vouchers")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<VoucherResponse> createVoucher(@Valid @RequestBody VoucherRequest request) {
        return ApiResponse.ok("Tạo Voucher thành công", service.createVoucher(request));
    }

    @PutMapping("/admin/vouchers/{id}")
    public ApiResponse<VoucherResponse> updateVoucher(
        @PathVariable Long id,
        @Valid @RequestBody VoucherRequest request
    ) {
        return ApiResponse.ok("Cập nhật Voucher thành công", service.updateVoucher(id, request));
    }

    @DeleteMapping("/admin/vouchers/{id}")
    public ApiResponse<Void> deleteVoucher(@PathVariable Long id) {
        service.deleteVoucher(id);
        return ApiResponse.ok("Đã xóa Voucher", null);
    }

    @GetMapping("/admin/blogs")
    public ApiResponse<PageResponse<BlogPostDetailResponse>> listAdminBlogPosts(
        @RequestParam(required = false) String keyword,
        @RequestParam(required = false) Boolean published,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "20") int size
    ) {
        var pageable = PageRequest.of(
            Math.max(0, page),
            Math.max(1, Math.min(size, 50)),
            Sort.by(Sort.Direction.DESC, "id")
        );
        return ApiResponse.ok(service.listAdminBlogPosts(keyword, published, pageable));
    }

    @GetMapping("/admin/blogs/{id}")
    public ApiResponse<BlogPostDetailResponse> getAdminBlogPost(@PathVariable Long id) {
        return ApiResponse.ok(service.getAdminBlogPostById(id));
    }

    @PatchMapping("/admin/blogs/{id}/visibility")
    public ApiResponse<BlogPostDetailResponse> updateBlogVisibility(
        @PathVariable Long id,
        @RequestParam boolean published
    ) {
        return ApiResponse.ok(
            published ? "Đã hiển thị bài viết công khai" : "Đã ẩn bài viết",
            service.setBlogVisibility(id, published)
        );
    }

    @PostMapping("/admin/blogs")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<BlogPostDetailResponse> createBlogPost(
        @AuthenticationPrincipal CustomUserDetails currentUser,
        @Valid @RequestBody BlogPostRequest request
    ) {
        return ApiResponse.ok(
            "Tạo bài viết cẩm nang thành công",
            service.createBlogPost(currentUser, request)
        );
    }

    @PutMapping("/admin/blogs/{id}")
    public ApiResponse<BlogPostDetailResponse> updateBlogPost(
        @PathVariable Long id,
        @Valid @RequestBody BlogPostRequest request
    ) {
        return ApiResponse.ok("Cập nhật bài viết thành công", service.updateBlogPost(id, request));
    }

    @DeleteMapping("/admin/blogs/{id}")
    public ApiResponse<Void> deleteBlogPost(@PathVariable Long id) {
        service.deleteBlogPost(id);
        return ApiResponse.ok("Đã xóa bài viết", null);
    }
}
