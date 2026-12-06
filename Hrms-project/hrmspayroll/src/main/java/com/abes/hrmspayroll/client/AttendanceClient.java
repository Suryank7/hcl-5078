package com.abes.hrmspayroll.client;

import com.abes.hrmspayroll.dto.MonthlyAttendanceResponse;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;

@FeignClient(name = "attendance-service")
public interface AttendanceClient {

    @GetMapping("/v1/user/api/attendance/employee/{empId}/monthly")
    MonthlyAttendanceResponse getMonthlyAttendance(
        @PathVariable("empId") Long empId,
        @RequestParam("month") int month,
        @RequestParam("year") int year
    );
}
