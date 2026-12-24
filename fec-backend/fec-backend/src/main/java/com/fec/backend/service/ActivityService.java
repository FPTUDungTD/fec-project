package com.fec.backend.service;

import com.fec.backend.exception.ApiException;
import com.fec.backend.model.ClubActivity;
import com.fec.backend.repository.ClubActivityRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

@Service
@RequiredArgsConstructor
public class ActivityService {

    private static final Set<String> VALID_CATEGORIES = Set.of("regular", "academic", "social", "contest");
    private static final Set<String> VALID_ICONS = Set.of("esc", "workshop", "debate", "bonding", "contest", "community");

    private final ClubActivityRepository activityRepository;

    public List<Map<String, Object>> listPublicActivities() {
        return activityRepository.findByActiveTrueOrderByDisplayOrderAscIdAsc().stream()
                .map(this::toDto)
                .toList();
    }

    public List<Map<String, Object>> listAllActivities() {
        return activityRepository.findAllByOrderByDisplayOrderAscIdAsc().stream()
                .map(this::toDto)
                .toList();
    }

    @Transactional
    public Map<String, Object> createActivity(Map<String, Object> body) {
        if (body == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Dữ liệu hoạt động không hợp lệ.");
        }

        ClubActivity activity = ClubActivity.builder()
                .active(true)
                .displayOrder((int) activityRepository.count() + 1)
                .build();

        applyFields(activity, body, true);
        return toDto(activityRepository.save(activity));
    }

    @Transactional
    public Map<String, Object> updateActivity(Long id, Map<String, Object> body) {
        if (body == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Dữ liệu cập nhật hoạt động không hợp lệ.");
        }
        ClubActivity existing = activityRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy hoạt động."));

        applyFields(existing, body, false);
        return toDto(activityRepository.save(existing));
    }

    @Transactional
    public void deleteActivity(Long id) {
        if (!activityRepository.existsById(id)) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy hoạt động.");
        }
        activityRepository.deleteById(id);
    }

    private void applyFields(ClubActivity target, Map<String, Object> body, boolean isCreate) {
        if (isCreate || body.containsKey("title")) {
            String title = stringVal(body.get("title"));
            if (title.isBlank()) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Vui lòng nhập tên hoạt động.");
            }
            if (title.length() > 200) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Tên hoạt động tối đa 200 ký tự.");
            }
            target.setTitle(title);
        }

        if (isCreate || body.containsKey("schedule")) {
            String schedule = stringVal(body.get("schedule"));
            if (schedule.isBlank()) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Vui lòng nhập lịch sinh hoạt.");
            }
            if (schedule.length() > 200) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Lịch sinh hoạt tối đa 200 ký tự.");
            }
            target.setSchedule(schedule);
        }

        if (isCreate || body.containsKey("location")) {
            String location = stringVal(body.get("location"));
            if (location.isBlank()) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Vui lòng nhập địa điểm tổ chức.");
            }
            if (location.length() > 200) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Địa điểm tối đa 200 ký tự.");
            }
            target.setLocation(location);
        }

        if (isCreate || body.containsKey("category")) {
            String category = stringVal(body.get("category")).toLowerCase(Locale.ROOT);
            if (!VALID_CATEGORIES.contains(category)) {
                category = "regular";
            }
            target.setCategory(category);
        }

        if (isCreate || body.containsKey("icon")) {
            String icon = stringVal(body.get("icon")).toLowerCase(Locale.ROOT);
            if (!VALID_ICONS.contains(icon)) {
                icon = "esc";
            }
            target.setIcon(icon);
        }

        if (body.containsKey("slug")) {
            String slug = stringVal(body.get("slug")).toLowerCase(Locale.ROOT);
            target.setSlug(slug.isBlank() ? null : slug.substring(0, Math.min(slug.length(), 80)));
        }

        if (isCreate || body.containsKey("tagline")) {
            String tagline = stringVal(body.get("tagline"));
            if (tagline.length() > 250) {
                tagline = tagline.substring(0, 250);
            }
            target.setTagline(tagline);
        }

        if (isCreate || body.containsKey("description")) {
            target.setDescription(stringVal(body.get("description")));
        }

        if (isCreate || body.containsKey("highlights")) {
            target.setHighlights(serializeHighlights(body.get("highlights")));
        }

        if (body.containsKey("displayOrder") && body.get("displayOrder") != null) {
            try {
                int order = Integer.parseInt(String.valueOf(body.get("displayOrder")).trim());
                target.setDisplayOrder(Math.max(0, order));
            } catch (NumberFormatException ignored) {
                // keep existing order
            }
        }

        if (body.containsKey("active") && body.get("active") != null) {
            Object rawActive = body.get("active");
            boolean active = Boolean.TRUE.equals(rawActive) || "true".equalsIgnoreCase(String.valueOf(rawActive));
            target.setActive(active);
        }
    }

    private String stringVal(Object val) {
        return val == null ? "" : String.valueOf(val).trim();
    }

    private String serializeHighlights(Object raw) {
        if (raw == null) return "";
        if (raw instanceof Collection<?> col) {
            List<String> lines = new ArrayList<>();
            for (Object item : col) {
                String s = stringVal(item);
                if (!s.isEmpty()) lines.add(s);
            }
            return String.join("\n", lines);
        }
        String text = String.valueOf(raw).replace("\r\n", "\n").replace("\r", "\n");
        List<String> lines = Arrays.stream(text.split("\n"))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .toList();
        return String.join("\n", lines);
    }

    public List<String> parseHighlights(String raw) {
        if (raw == null || raw.isBlank()) return List.of();
        return Arrays.stream(raw.replace("\r\n", "\n").split("\n"))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .toList();
    }

    public Map<String, Object> toDto(ClubActivity a) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", a.getId());
        map.put("slug", a.getSlug());
        map.put("category", a.getCategory());
        map.put("icon", a.getIcon());
        map.put("title", a.getTitle());
        map.put("tagline", a.getTagline() != null ? a.getTagline() : "");
        map.put("schedule", a.getSchedule());
        map.put("location", a.getLocation());
        map.put("description", a.getDescription() != null ? a.getDescription() : "");
        map.put("highlights", parseHighlights(a.getHighlights()));
        map.put("displayOrder", a.getDisplayOrder());
        map.put("active", a.isActive());
        map.put("createdAt", a.getCreatedAt());
        map.put("updatedAt", a.getUpdatedAt());
        return map;
    }
}
