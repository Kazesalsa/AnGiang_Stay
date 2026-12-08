package com.angiangstay.common.util;

/**
 * Làm sạch chuỗi đầu vào cơ bản chống XSS cho các trường văn bản người dùng nhập.
 */
public final class InputSanitizer {

    private InputSanitizer() {
    }

    public static String sanitizePlainText(String input) {
        if (input == null) {
            return null;
        }
        return input
                .replaceAll("(?i)<script[^>]*>.*?</script>", "")
                .replaceAll("<[^>]+>", "")
                .trim();
    }
}
