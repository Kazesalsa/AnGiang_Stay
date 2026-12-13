package com.angiangstay.module.marketing.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.util.List;

@Data
public class BlogPostRequest {

    @NotBlank(message = "Tiêu đề bài viết không được để trống")
    @Size(max = 255, message = "Tiêu đề tối đa 255 ký tự")
    private String title;

    @Size(max = 180, message = "Slug tối đa 180 ký tự")
    private String slug;

    @NotBlank(message = "Mô tả SEO (metaDesc) không được để trống")
    @Size(max = 300, message = "Mô tả SEO tối đa 300 ký tự")
    private String metaDesc;

    @NotBlank(message = "Nội dung bài viết không được để trống")
    private String content;

    private List<Long> recommendedHomestayIds;
}
