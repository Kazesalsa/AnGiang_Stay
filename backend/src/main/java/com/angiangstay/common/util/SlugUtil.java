package com.angiangstay.common.util;

import java.text.Normalizer;
import java.util.Locale;
import java.util.function.Predicate;

/**
 * Tiện ích tạo URL slug chuẩn SEO từ tiếng Việt có dấu và tự động xử lý trùng slug (-2, -3...).
 */
public final class SlugUtil {

    private SlugUtil() {
    }

    public static String toSlug(String input) {
        if (input == null || input.isBlank()) {
            return "";
        }
        String replaced = input.replace('đ', 'd').replace('Đ', 'D');
        String normalized = Normalizer.normalize(replaced, Normalizer.Form.NFD)
                .replaceAll("\\p{InCombiningDiacriticalMarks}+", "");
        return normalized
                .toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9\\s-]", "")
                .trim()
                .replaceAll("[\\s-]+", "-");
    }

    public static String resolveUniqueSlug(
            String requestedSlug,
            String fallbackText,
            String currentSlug,
            String defaultSlug,
            Predicate<String> existsBySlug
    ) {
        String baseSlug = toSlug(requestedSlug != null && !requestedSlug.isBlank() ? requestedSlug : fallbackText);
        if (baseSlug.isBlank()) {
            baseSlug = defaultSlug;
        }
        if (baseSlug.equals(currentSlug)) {
            return baseSlug;
        }
        String candidate = baseSlug;
        int suffix = 2;
        while (existsBySlug.test(candidate)) {
            candidate = baseSlug + "-" + suffix++;
        }
        return candidate;
    }
}
