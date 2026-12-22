package com.angiangstay.module.zone.service;

import com.angiangstay.common.enums.ZoneCode;
import com.angiangstay.common.exception.ResourceNotFoundException;
import com.angiangstay.common.util.HaversineUtil;
import com.angiangstay.module.zone.dto.*;
import com.angiangstay.module.zone.entity.Attraction;
import com.angiangstay.module.zone.repository.AttractionRepository;
import com.angiangstay.module.zone.repository.ZoneRepository;
import java.math.BigDecimal;
import java.util.Comparator;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class ZoneService {

    private final ZoneRepository zoneRepository;
    private final AttractionRepository attractionRepository;

    @Transactional(readOnly = true)
    public List<ZoneResponse> listZones() {
        return zoneRepository
            .findAll(Sort.by(Sort.Direction.ASC, "id"))
            .stream()
            .map(ZoneResponse::from)
            .toList();
    }

    @Transactional(readOnly = true)
    public List<AttractionResponse> listAttractions(ZoneCode zoneCode, Double fromLat, Double fromLng) {
        List<Attraction> attractions =
            zoneCode != null
                ? attractionRepository.findByZone_Code(zoneCode)
                : attractionRepository.findAll(Sort.by(Sort.Direction.ASC, "id"));
        boolean withDist = fromLat != null && fromLng != null;
        return attractions
            .stream()
            .map(a ->
                AttractionResponse.from(
                    a,
                    withDist
                        ? HaversineUtil.distanceKm(
                              fromLat,
                              fromLng,
                              a.getLat().doubleValue(),
                              a.getLng().doubleValue()
                          )
                        : null
                )
            )
            .sorted(
                withDist
                    ? Comparator.comparing(AttractionResponse::distanceKm)
                    : Comparator.comparing(AttractionResponse::id)
            )
            .toList();
    }

    @Transactional(readOnly = true)
    public List<AttractionResponse> getNearbyAttractions(BigDecimal lat, BigDecimal lng, int limit) {
        return listAttractions(null, lat.doubleValue(), lng.doubleValue()).stream().limit(limit).toList();
    }

    @Transactional
    public AttractionResponse createAttraction(AttractionRequest request) {
        return save(new Attraction(), request);
    }

    @Transactional
    public AttractionResponse updateAttraction(Long id, AttractionRequest request) {
        return save(
            attractionRepository
                .findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy điểm tham quan id=" + id)),
            request
        );
    }

    @Transactional
    public void deleteAttraction(Long id) {
        if (!attractionRepository.existsById(id)) {
            throw new ResourceNotFoundException("Không tìm thấy điểm tham quan id=" + id);
        }
        attractionRepository.deleteById(id);
    }

    private AttractionResponse save(Attraction a, AttractionRequest r) {
        a.setZone(
            zoneRepository
                .findById(r.zoneId())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy phân khu id=" + r.zoneId()))
        );
        a.setName(r.name().trim());
        a.setCategory(r.category().trim());
        a.setLat(r.lat());
        a.setLng(r.lng());
        return AttractionResponse.from(attractionRepository.save(a), null);
    }
}
