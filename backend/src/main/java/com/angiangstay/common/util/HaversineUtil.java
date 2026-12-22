package com.angiangstay.common.util;

import java.math.*;

public final class HaversineUtil {

    private HaversineUtil() {}

    public static double distanceKm(double lat1, double lng1, double lat2, double lng2) {
        double dLat = Math.toRadians(lat2 - lat1),
            dLng = Math.toRadians(lng2 - lng1);
        double a =
            Math.pow(Math.sin(dLat / 2.0), 2) +
            Math.cos(Math.toRadians(lat1)) *
                Math.cos(Math.toRadians(lat2)) *
                Math.pow(Math.sin(dLng / 2.0), 2);
        return BigDecimal.valueOf(12742.0 * Math.asin(Math.sqrt(Math.min(1.0, a))))
            .setScale(2, RoundingMode.HALF_UP)
            .doubleValue();
    }
}
