package com.angiangstay.module.zone.service;

import com.angiangstay.common.enums.ZoneCode;
import com.angiangstay.common.exception.BusinessException;
import com.angiangstay.common.exception.ResourceNotFoundException;
import com.angiangstay.common.util.HaversineUtil;
import com.angiangstay.common.util.InputSanitizer;
import com.angiangstay.module.zone.dto.*;
import com.angiangstay.module.zone.entity.Attraction;
import com.angiangstay.module.zone.entity.Zone;
import com.angiangstay.module.zone.repository.AttractionRepository;
import com.angiangstay.module.zone.repository.ZoneRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.Comparator;
import java.util.List;

@Service
@RequiredArgsConstructor
public class ZoneService {

    private final ZoneRepository zoneRepository;
    private final AttractionRepository attractionRepository;

    @Transactional(readOnly = true)
    public List<ZoneResponse> listZones() {
        return zoneRepository.findAll(Sort.by(Sort.Direction.ASC, "id"))
                .stream()
                .map(ZoneResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public ZoneResponse getZoneByCode(ZoneCode code) {
        Zone zone = zoneRepository.findByCode(code)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy phân khu " + code));
        return ZoneResponse.from(zone);
    }

    @Transactional(readOnly = true)
    public List<AttractionResponse> listAttractions(ZoneCode zoneCode, Double fromLat, Double fromLng) {
        List<Attraction> attractions = zoneCode != null
                ? attractionRepository.findByZone_Code(zoneCode)
                : attractionRepository.findAll(Sort.by(Sort.Direction.ASC, "id"));

        boolean calculateDistance = fromLat != null && fromLng != null;
        return attractions.stream()
                .map(a -> {
                    Double dist = calculateDistance
                            ? HaversineUtil.distanceKm(fromLat, fromLng, a.getLat().doubleValue(), a.getLng().doubleValue())
                            : null;
                    return AttractionResponse.from(a, dist);
                })
                .sorted(calculateDistance
                        ? Comparator.comparing(AttractionResponse::getDistanceKm)
                        : Comparator.comparing(AttractionResponse::getId))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<AttractionResponse> getNearbyAttractions(BigDecimal lat, BigDecimal lng, int limit) {
        return listAttractions(null, lat.doubleValue(), lng.doubleValue())
                .stream()
                .limit(limit)
                .toList();
    }

    @Transactional
    public ZoneResponse createZone(ZoneRequest request) {
        if (zoneRepository.findByCode(request.getCode()).isPresent()) {
            throw new BusinessException(HttpStatus.CONFLICT, "ZONE_EXISTS", "Phân khu " + request.getCode() + " đã tồn tại");
        }
        Zone zone = Zone.builder()
                .code(request.getCode())
                .name(InputSanitizer.sanitizePlainText(request.getName()))
                .centerLat(request.getCenterLat())
                .centerLng(request.getCenterLng())
                .build();
        return ZoneResponse.from(zoneRepository.save(zone));
    }

    @Transactional
    public ZoneResponse updateZone(Long id, ZoneRequest request) {
        Zone zone = zoneRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy phân khu id=" + id));
        zone.setCode(request.getCode());
        zone.setName(InputSanitizer.sanitizePlainText(request.getName()));
        zone.setCenterLat(request.getCenterLat());
        zone.setCenterLng(request.getCenterLng());
        return ZoneResponse.from(zoneRepository.save(zone));
    }

    @Transactional
    public AttractionResponse createAttraction(AttractionRequest request) {
        Zone zone = zoneRepository.findById(request.getZoneId())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy phân khu id=" + request.getZoneId()));
        Attraction attraction = Attraction.builder()
                .zone(zone)
                .name(InputSanitizer.sanitizePlainText(request.getName()))
                .category(InputSanitizer.sanitizePlainText(request.getCategory()))
                .lat(request.getLat())
                .lng(request.getLng())
                .build();
        return AttractionResponse.from(attractionRepository.save(attraction), null);
    }

    @Transactional
    public AttractionResponse updateAttraction(Long id, AttractionRequest request) {
        Attraction attraction = attractionRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy điểm tham quan id=" + id));
        Zone zone = zoneRepository.findById(request.getZoneId())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy phân khu id=" + request.getZoneId()));
        attraction.setZone(zone);
        attraction.setName(InputSanitizer.sanitizePlainText(request.getName()));
        attraction.setCategory(InputSanitizer.sanitizePlainText(request.getCategory()));
        attraction.setLat(request.getLat());
        attraction.setLng(request.getLng());
        return AttractionResponse.from(attractionRepository.save(attraction), null);
    }

    @Transactional
    public void deleteAttraction(Long id) {
        if (!attractionRepository.existsById(id)) {
            throw new ResourceNotFoundException("Không tìm thấy điểm tham quan id=" + id);
        }
        attractionRepository.deleteById(id);
    }
}
