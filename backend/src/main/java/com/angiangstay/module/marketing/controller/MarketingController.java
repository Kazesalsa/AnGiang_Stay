package com.angiangstay.module.marketing.controller;

import com.angiangstay.common.response.ApiResponse;
import com.angiangstay.common.response.PageResponse;
import com.angiangstay.common.security.CustomUserDetails;
import com.angiangstay.module.marketing.dto.*;
import com.angiangstay.module.marketing.service.MarketingService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequiredArgsConstructor
public class MarketingController {

    private final MarketingService marketingService;

    // --- PUBLIC ---

    @GetMapping("/api/v1/public/vouchers")
    public ResponseEntity<ApiResponse<List<VoucherResponse>>> listActiveVouchers() {
        return ResponseEntity.ok(ApiResponse.ok(marketingService.listActivePublicVouchers()));
    }

    @GetMapping("/api/v1/public/blogs")
    public ResponseEntity<ApiResponse<PageResponse<BlogPostDetailResponse>>> listBlogPosts(
            @RequestParam(required = false) String keyword,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size
    ) {
        PageRequest pageable = PageRequest.of(Math.max(0, page), Math.max(1, Math.min(size, 50)), Sort.by(Sort.Direction.DESC, "id"));
        return ResponseEntity.ok(ApiResponse.ok(marketingService.listPublicBlogPosts(keyword, pageable)));
    }

    @GetMapping("/api/v1/public/blogs/{slug}")
    public ResponseEntity<ApiResponse<BlogPostDetailResponse>> getBlogPostBySlug(@PathVariable String slug) {
        return ResponseEntity.ok(ApiResponse.ok(marketingService.getPublicBlogPostBySlug(slug)));
    }

    // --- ADMIN ---

    @GetMapping("/api/v1/admin/vouchers")
    public ResponseEntity<ApiResponse<List<VoucherResponse>>> listAllVouchers() {
        return ResponseEntity.ok(ApiResponse.ok(marketingService.listAllVouchers()));
    }

    @PostMapping("/api/v1/admin/vouchers")
    public ResponseEntity<ApiResponse<VoucherResponse>> createVoucher(@Valid @RequestBody VoucherRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Tạo Voucher thành công", marketingService.createVoucher(request)));
    }

    @PutMapping("/api/v1/admin/vouchers/{id}")
    public ResponseEntity<ApiResponse<VoucherResponse>> updateVoucher(
            @PathVariable Long id,
            @Valid @RequestBody VoucherRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Cập nhật Voucher thành công", marketingService.updateVoucher(id, request)));
    }

    @DeleteMapping("/api/v1/admin/vouchers/{id}")
    public ResponseEntity<ApiResponse<Void>> deleteVoucher(@PathVariable Long id) {
        marketingService.deleteVoucher(id);
        return ResponseEntity.ok(ApiResponse.ok("Đã xóa Voucher", null));
    }

    @PostMapping("/api/v1/admin/blogs")
    public ResponseEntity<ApiResponse<BlogPostDetailResponse>> createBlogPost(
            @AuthenticationPrincipal CustomUserDetails currentUser,
            @Valid @RequestBody BlogPostRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Tạo bài viết cẩm nang thành công", marketingService.createBlogPost(currentUser, request)));
    }

    @PutMapping("/api/v1/admin/blogs/{id}")
    public ResponseEntity<ApiResponse<BlogPostDetailResponse>> updateBlogPost(
            @PathVariable Long id,
            @Valid @RequestBody BlogPostRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Cập nhật bài viết thành công", marketingService.updateBlogPost(id, request)));
    }

    @DeleteMapping("/api/v1/admin/blogs/{id}")
    public ResponseEntity<ApiResponse<Void>> deleteBlogPost(@PathVariable Long id) {
        marketingService.deleteBlogPost(id);
        return ResponseEntity.ok(ApiResponse.ok("Đã xóa bài viết", null));
    }
}
