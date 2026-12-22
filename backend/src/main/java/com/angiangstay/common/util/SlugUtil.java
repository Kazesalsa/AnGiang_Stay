package com.angiangstay.common.util;

import java.text.Normalizer;
import java.util.Locale;
import java.util.function.Predicate;

public final class SlugUtil {

    private SlugUtil() {}

    public static String toSlug(String input) {
        if (input == null || input.isBlank()) return "";
        String s = Normalizer.normalize(
            input.replace('đ', 'd').replace('Đ', 'D'),
            Normalizer.Form.NFD
        ).replaceAll("\\p{InCombiningDiacriticalMarks}+", "");
        return s.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9\\s-]", "").trim().replaceAll("[\\s-]+", "-");
    }

    public static String resolveUniqueSlug(
        String req,
        String fallback,
        String cur,
        String def,
        Predicate<String> exists
    ) {
        String base = toSlug(req != null && !req.isBlank() ? req : fallback);
        if (base.isBlank()) base = def;
        if (base.equals(cur)) return base;
        String cand = base;
        for (int i = 2; exists.test(cand); i++) cand = base + "-" + i;
        return cand;
    }
}
