package com.fec.backend.controller;

import com.fec.backend.model.Event;
import com.fec.backend.model.User;
import com.fec.backend.service.EventService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class EventController {

    private final EventService eventService;

    @GetMapping("/events")
    public ResponseEntity<List<Map<String, Object>>> listEvents(@AuthenticationPrincipal User user) {
        return ResponseEntity.ok(eventService.getAllEvents(user));
    }

    @PostMapping("/events/{id}/register")
    public ResponseEntity<Map<String, Object>> registerEvent(
            @PathVariable Long id,
            @AuthenticationPrincipal User user
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(eventService.registerForEvent(id, user));
    }

    @GetMapping("/tickets/my")
    public ResponseEntity<List<Map<String, Object>>> getMyTickets(@AuthenticationPrincipal User user) {
        return ResponseEntity.ok(eventService.getMyTickets(user));
    }

    @PostMapping("/admin/events")
    public ResponseEntity<Event> createEvent(@RequestBody Event event) {
        return ResponseEntity.status(HttpStatus.CREATED).body(eventService.createEvent(event));
    }

    @PutMapping("/admin/events/{id}")
    public ResponseEntity<Event> updateEvent(@PathVariable Long id, @RequestBody Event event) {
        return ResponseEntity.ok(eventService.updateEvent(id, event));
    }

    @DeleteMapping("/admin/events/{id}")
    public ResponseEntity<Map<String, String>> deleteEvent(@PathVariable Long id) {
        eventService.deleteEvent(id);
        return ResponseEntity.ok(Map.of("message", "Đã xóa sự kiện thành công."));
    }

    @GetMapping("/admin/events/{id}/tickets")
    public ResponseEntity<List<Map<String, Object>>> getEventTickets(@PathVariable Long id) {
        return ResponseEntity.ok(eventService.getEventTickets(id));
    }
}
