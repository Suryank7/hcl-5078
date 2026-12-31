
package org.abes.hrmsdatabse.repository;

import org.abes.hrmsdatabse.model.Attendance;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

@Repository
public interface AttendanceRepository
        extends JpaRepository<Attendance, Long> {

    // 1. Check whether attendance is already marked for an employee on a date
    boolean existsByEmployee_EmpIdAndAttendancedate(
            long empId,
            LocalDate attendancedate
    );

    // 1b. Fetch the attendance record for an employee on a date
    Optional<Attendance> findByEmployee_EmpIdAndAttendancedate(
            long empId,
            LocalDate attendancedate
    );

    // 1c. Delete all attendance records for an employee
    void deleteByEmployee_EmpId(long empId);

    // 2. Fetch all attendance records for an employee, newest first
    List<Attendance> findByEmployee_EmpIdOrderByAttendancedateDesc(
            long empId
    );

    // 3. Count distinct present days within a given month
    @Query("""
            SELECT COUNT(DISTINCT a.attendancedate)
            FROM Attendance a
            WHERE a.employee.empId = :empId
            AND a.attendancedate BETWEEN :startDate AND :endDate
            """)
    long countPresentDays(
            @Param("empId") long empId,
            @Param("startDate") LocalDate startDate,
            @Param("endDate") LocalDate endDate
    );
}


//package org.abes.hrmsdatabse.repository;
//
//import org.abes.hrmsdatabse.model.Attendance;
//import org.springframework.data.jpa.repository.JpaRepository;
//import org.springframework.data.jpa.repository.Query;
//import org.springframework.data.repository.query.Param;
//import org.springframework.stereotype.Repository;
//
//import java.time.LocalDate;
//
//@Repository
//public interface AttendanceRepository extends JpaRepository<Attendance,Long> {
//    //boolean existsByEmployeeEmpIdAndAttendanceDate(Long empId, LocalDate attendanceDate);
//
//    @Query("""
//		        SELECT COUNT(DISTINCT a.attendancedate)
//		        FROM attendance a
//		        WHERE a.employee.empId = :empId
//		        AND a.attendancedate BETWEEN :startDate AND :endDate
//		    """)
//    long countPresentDays(
//            @Param("empId") long empId,
//            @Param("startDate") LocalDate startDate,
//            @Param("endDate") LocalDate endDate
//    );
//
//
//}

//package org.abes.hrmsdatabse.repository;
//
//import org.abes.hrmsdatabse.model.Attendance;
//import org.springframework.data.jpa.repository.JpaRepository;
//import org.springframework.stereotype.Repository;
//import java.time.LocalDate;
//import java.util.List;
//
//@Repository
//public interface AttendanceRepository extends JpaRepository<Attendance, Long> {
//
//    // Correct Spring keyword is "existsBy", followed by your property names
//    boolean existsByEmployee_EmpIdAndAttendancedate(Long empId, LocalDate date);
//
//    List<Attendance> findByEmployee_EmpIdOrderByAttendancedateDesc(Long empId);
//}