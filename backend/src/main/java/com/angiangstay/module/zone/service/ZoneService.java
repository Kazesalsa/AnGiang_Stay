package com.angiangstay.module.zone.service;

import com.angiangstay.common.enums.ZoneCode;
import com.angiangstay.common.exception.ResourceNotFoundException;
import com.angiangstay.common.util.HaversineUtil;
import com.angiangstay.module.zone.dto.AttractionRequest;
import com.angiangstay.module.zone.dto.AttractionResponse;
import com.angiangstay.module.zone.dto.ZoneResponse;
import com.angiangstay.module.zone.entity.Attraction;
import com.angiangstay.module.zone.entity.Zone;
import com.angiangstay.module.zone.repository.AttractionRepository;
import com.angiangstay.module.zone.repository.ZoneRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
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
    public List<AttractionResponse> listAttractions(ZoneCode zoneCode, Double fromLat, Double fromLng) {
        List<Attraction> attractions = zoneCode != null
                ? attractionRepository.findByZone_Code(zoneCode)
                : attractionRepository.findAll(Sort.by(Sort.Direction.ASC, "id"));

        boolean withDist = fromLat != null && fromLng != null;
        return attractions.stream()
                .map(a -> AttractionResponse.from(a, withDist
                        ? HaversineUtil.distanceKm(fromLat, fromLng, a.getLat().doubleValue(), a.getLng().doubleValue())
                        : null))
                .sorted(withDist
                        ? Comparator.comparing(AttractionResponse::getDistanceKm)
                        : Comparator.comparing(AttractionResponse::getId))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<AttractionResponse> getNearbyAttractions(BigDecimal lat, BigDecimal lng, int limit) {
        return listAttractions(null, lat.doubleValue(), lng.doubleValue()).stream().limit(limit).toList();
    }

    @Transactional
    public AttractionResponse createAttraction(AttractionRequest request) {
        Zone zone = zoneRepository.findById(request.getZoneId())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy phân khu id=" + request.getZoneId()));
        Attraction saved = attractionRepository.save(Attraction.builder()
                .zone(zone)
                .name(request.getName().trim())
                .category(request.getCategory().trim())
                .lat(request.getLat())
                .lng(request.getLng())
                .build());
        return AttractionResponse.from(saved, null);
    }

    @Transactional
    public AttractionResponse updateAttraction(Long id, AttractionRequest request) {
        Attraction attraction = attractionRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy điểm tham quan id=" + id));
        Zone zone = zoneRepository.findById(request.getZoneId())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy phân khu id=" + request.getZoneId()));
        attraction.setZone(zone);
        attraction.setName(request.getName().trim());
        attraction.setCategory(request.getCategory().trim());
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
