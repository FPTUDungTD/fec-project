package com.fec.backend.service;

import com.fec.backend.exception.ApiException;
import com.fec.backend.model.Certificate;
import com.fec.backend.model.Event;
import com.fec.backend.model.EventTicket;
import com.fec.backend.model.User;
import com.fec.backend.repository.CertificateRepository;
import com.fec.backend.repository.EventRepository;
import com.fec.backend.repository.EventTicketRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.*;

@Service
@RequiredArgsConstructor
public class EventService {

    private final EventRepository eventRepository;
    private final EventTicketRepository ticketRepository;
    private final CertificateRepository certificateRepository;

    public List<Map<String, Object>> getAllEvents(User currentUser) {
        List<Event> events = eventRepository.findAllByOrderByEventDateDesc();
        Map<Long, EventTicket> myTicketsByEvent = new HashMap<>();
        if (currentUser != null) {
            ticketRepository.findByUserUserIdOrderByCreatedAtDesc(currentUser.getUserId())
                    .forEach(t -> myTicketsByEvent.put(t.getEvent().getId(), t));
        }

        Map<Long, Long> checkedInCounts = new HashMap<>();
        for (Object[] row : ticketRepository.countGroupedByEventIdAndStatus("CHECKED_IN")) {
            checkedInCounts.put(((Number) row[0]).longValue(), ((Number) row[1]).longValue());
        }

        return events.stream()
                .map(evt -> toEventDto(evt, myTicketsByEvent.get(evt.getId()), checkedInCounts.getOrDefault(evt.getId(), 0L)))
                .toList();
    }

    @Transactional
    public Event createEvent(Event event) {
        if (event == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Dữ liệu sự kiện không hợp lệ.");
        }
        event.setId(null);

        String title = event.getTitle() != null ? event.getTitle().trim() : "";
        if (title.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Vui lòng nhập tên sự kiện.");
        }
        if (title.length() > 200) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Tên sự kiện tối đa 200 ký tự.");
        }
        event.setTitle(title);

        String category = event.getCategory() != null ? event.getCategory().trim() : "";
        event.setCategory(category.isBlank() ? "Workshop" : category);

        if (event.getEventDate() == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Vui lòng chọn ngày tổ chức sự kiện.");
        }

        String timeRange = event.getTimeRange() != null ? event.getTimeRange().trim() : "";
        event.setTimeRange(timeRange.isBlank() ? "08:00 - 17:00" : timeRange);

        String location = event.getLocation() != null ? event.getLocation().trim() : "";
        if (location.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Vui lòng nhập địa điểm tổ chức sự kiện.");
        }
        if (location.length() > 200) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Địa điểm tối đa 200 ký tự.");
        }
        event.setLocation(location);

        if (event.getSpeaker() != null) {
            String speaker = event.getSpeaker().trim();
            event.setSpeaker(speaker.isEmpty() ? null : speaker);
        }

        event.setRegisteredCount(Math.max(0, event.getRegisteredCount()));
        if (event.getMaxCapacity() <= 0) event.setMaxCapacity(100);
        if (event.getStatus() == null || event.getStatus().isBlank()) event.setStatus("UPCOMING");
        return eventRepository.save(event);
    }

    @Transactional
    public Event updateEvent(Long id, Event updated) {
        if (updated == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Dữ liệu cập nhật sự kiện không hợp lệ.");
        }
        Event existing = eventRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy sự kiện."));

        String title = updated.getTitle() != null ? updated.getTitle().trim() : "";
        if (title.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Vui lòng nhập tên sự kiện.");
        }
        if (title.length() > 200) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Tên sự kiện tối đa 200 ký tự.");
        }
        existing.setTitle(title);

        String category = updated.getCategory() != null ? updated.getCategory().trim() : "";
        existing.setCategory(category.isBlank() ? existing.getCategory() : category);

        existing.setDescription(updated.getDescription() != null ? updated.getDescription().trim() : "");

        if (updated.getSpeaker() != null) {
            String speaker = updated.getSpeaker().trim();
            existing.setSpeaker(speaker.isEmpty() ? null : speaker);
        } else {
            existing.setSpeaker(null);
        }

        if (updated.getEventDate() != null) {
            existing.setEventDate(updated.getEventDate());
        }

        String timeRange = updated.getTimeRange() != null ? updated.getTimeRange().trim() : "";
        existing.setTimeRange(timeRange.isBlank() ? existing.getTimeRange() : timeRange);

        String location = updated.getLocation() != null ? updated.getLocation().trim() : "";
        if (location.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Vui lòng nhập địa điểm tổ chức sự kiện.");
        }
        if (location.length() > 200) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Địa điểm tối đa 200 ký tự.");
        }
        existing.setLocation(location);

        if (updated.getMaxCapacity() > 0) {
            if (updated.getMaxCapacity() < existing.getRegisteredCount()) {
                throw new ApiException(
                        HttpStatus.BAD_REQUEST,
                        "Sức chứa tối đa không thể nhỏ hơn số người đã đăng ký (" + existing.getRegisteredCount() + ")."
                );
            }
            existing.setMaxCapacity(updated.getMaxCapacity());
        }

        if (updated.getStatus() != null && !updated.getStatus().isBlank()) {
            existing.setStatus(updated.getStatus().trim().toUpperCase(Locale.ROOT));
        }

        return eventRepository.save(existing);
    }

    @Transactional
    public void deleteEvent(Long id) {
        if (!eventRepository.existsById(id)) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy sự kiện.");
        }
        List<EventTicket> tickets = ticketRepository.findByEventIdOrderByCreatedAtDesc(id);
        if (!tickets.isEmpty()) {
            List<Certificate> linkedCertificates = new ArrayList<>();
            for (EventTicket ticket : tickets) {
                certificateRepository.findByTicketId(ticket.getId()).ifPresent(cert -> {
                    cert.setTicket(null);
                    linkedCertificates.add(cert);
                });
            }
            if (!linkedCertificates.isEmpty()) {
                certificateRepository.saveAllAndFlush(linkedCertificates);
            }
            ticketRepository.deleteAll(tickets);
            ticketRepository.flush();
        }
        eventRepository.deleteById(id);
    }

    /**
     * Concurrency-safe event registration using DB Transaction + PESSIMISTIC_WRITE lock
     * to prevent overbooking when concurrent requests compete for the last seats.
     */
    @Transactional
    public Map<String, Object> registerForEvent(Long eventId, User user) {
        Event event = eventRepository.findByIdForUpdate(eventId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy sự kiện."));

        if (!"UPCOMING".equalsIgnoreCase(event.getStatus())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Sự kiện hiện không mở đăng ký.");
        }

        Optional<EventTicket> existingTicket = ticketRepository.findByEventIdAndUserUserId(eventId, user.getUserId());
        if (existingTicket.isPresent()) {
            throw new ApiException(HttpStatus.CONFLICT, "Bạn đã đăng ký tham gia sự kiện này rồi.");
        }

        if (event.getRegisteredCount() >= event.getMaxCapacity()) {
            throw new ApiException(HttpStatus.CONFLICT, "Rất tiếc, sự kiện đã đủ số lượng chỗ tối đa (Sold Out).");
        }

        event.setRegisteredCount(event.getRegisteredCount() + 1);
        eventRepository.save(event);

        EventTicket ticket = EventTicket.builder()
                .ticketCode(UUID.randomUUID().toString()) // UUID v4 unique QR ticket code
                .event(event)
                .user(user)
                .attendeeName(user.getFullName() != null && !user.getFullName().isBlank() ? user.getFullName() : user.getUsername())
                .attendeeEmail(user.getEmail())
                .studentId(user.getStudentId())
                .status("REGISTERED")
                .build();
        ticket = ticketRepository.save(ticket);

        return toTicketDto(ticket);
    }

    public List<Map<String, Object>> getMyTickets(User user) {
        return ticketRepository.findByUserUserIdOrderByCreatedAtDesc(user.getUserId()).stream()
                .map(this::toTicketDto)
                .toList();
    }

    public List<Map<String, Object>> getEventTickets(Long eventId) {
        return ticketRepository.findByEventIdOrderByCreatedAtDesc(eventId).stream()
                .map(this::toTicketDto)
                .toList();
    }

    public Map<String, Object> toEventDto(Event evt, EventTicket myTicket) {
        return toEventDto(evt, myTicket, ticketRepository.countByEventIdAndStatus(evt.getId(), "CHECKED_IN"));
    }

    public Map<String, Object> toEventDto(Event evt, EventTicket myTicket, long checkedInCount) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", evt.getId());
        map.put("title", evt.getTitle());
        map.put("category", evt.getCategory());
        map.put("description", evt.getDescription());
        map.put("speaker", evt.getSpeaker());
        map.put("eventDate", evt.getEventDate());
        map.put("timeRange", evt.getTimeRange());
        map.put("location", evt.getLocation());
        map.put("maxCapacity", evt.getMaxCapacity());
        map.put("registeredCount", evt.getRegisteredCount());
        map.put("remainingSeats", Math.max(0, evt.getMaxCapacity() - evt.getRegisteredCount()));
        map.put("status", evt.getStatus());
        map.put("checkedInCount", checkedInCount);
        map.put("myTicket", myTicket != null ? toTicketDto(myTicket) : null);
        return map;
    }

    public Map<String, Object> toTicketDto(EventTicket ticket) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", ticket.getId());
        map.put("ticketCode", ticket.getTicketCode());
        map.put("eventId", ticket.getEvent().getId());
        map.put("eventTitle", ticket.getEvent().getTitle());
        map.put("eventDate", ticket.getEvent().getEventDate());
        map.put("eventTime", ticket.getEvent().getTimeRange());
        map.put("eventLocation", ticket.getEvent().getLocation());
        map.put("attendeeName", ticket.getAttendeeName());
        map.put("attendeeEmail", ticket.getAttendeeEmail());
        map.put("studentId", ticket.getStudentId());
        map.put("status", ticket.getStatus());
        map.put("checkedInAt", ticket.getCheckedInAt());
        map.put("checkedInBy", ticket.getCheckedInBy());
        map.put("createdAt", ticket.getCreatedAt());
        return map;
    }
}
