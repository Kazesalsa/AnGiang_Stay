package com.angiangstay.common.util;

import java.math.BigDecimal;
import java.math.RoundingMode;

/**
 * Công thức Haversine tính khoảng cách (km) giữa 2 tọa độ GPS, khớp với fn_haversine_km trong PostgreSQL.
 */
public final class HaversineUtil {

    private static final double EARTH_RADIUS_KM = 6371.0;

    private HaversineUtil() {
    }

    public static double distanceKm(double lat1, double lng1, double lat2, double lng2) {
        double dLat = Math.toRadians(lat2 - lat1);
        double dLng = Math.toRadians(lng2 - lng1);
        double a = Math.pow(Math.sin(dLat / 2.0), 2)
                + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2))
                * Math.pow(Math.sin(dLng / 2.0), 2);
        double distance = 2.0 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(Math.min(1.0, a)));
        return BigDecimal.valueOf(distance).setScale(2, RoundingMode.HALF_UP).doubleValue();
    }
}
