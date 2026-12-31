
package org.abes.hrmsdatabse.controller;

import org.abes.hrmsdatabse.dto.MonthlyAttendanceResponse;
import org.abes.hrmsdatabse.model.Attendance;
import org.abes.hrmsdatabse.service.AttendanceService;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/v1/user/api/attendance")
public class AttendanceController {

    @Autowired
    private AttendanceService attendanceService;

    // 1. Get all attendance records for an employee
    @GetMapping("/by-employee/{empId}")
    public List<Attendance> getAttendanceForEmployee(
            @PathVariable("empId") long empId) {

        return attendanceService.getAttendanceForEmployee(empId);
    }

    // 2. Mark employee attendance
    @PostMapping("/markattendance")
    public String markAttendance(
            @RequestBody Attendance attendance) {

        return attendanceService.markAttendance(attendance);
    }

    // 3. Get monthly attendance for payroll calculation
    @GetMapping("/employee/{empId}/monthly")
    public ResponseEntity<MonthlyAttendanceResponse> getMonthlyAttendance(
            @PathVariable("empId") long empId,
            @RequestParam("month") int month,
            @RequestParam("year") int year) {

        return ResponseEntity.ok(
                attendanceService.getMonthlyAttendance(
                        empId, month, year
                )
        );
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<String> handleBadRequest(IllegalArgumentException ex) {
        return ResponseEntity.badRequest().body(ex.getMessage());
    }
}



//package org.abes.hrmsdatabse.controller;
//
//import org.springframework.web.bind.annotation.PostMapping;
//import org.springframework.web.bind.annotation.RequestBody;
//import org.springframework.web.bind.annotation.RequestMapping;
//import org.springframework.web.bind.annotation.RestController;
//
//@RestController
//@RequestMapping("/v1/user/attendance")
//public class AttendanceController {
//
//    @PostMapping("/markattendance")
//    public string markattnedance(@RequestBody Attendance attendance){
//       return attendanceService.markAttendance(attendance);
//
//    }
//}
