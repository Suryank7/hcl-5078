package com.abes.hrmspayroll.dto;

public class MonthlyAttendanceResponse {
    private long empId;
    private String empName;
    private String designation;
    private int month;
    private int year;
    private long presentDays;

    public long getEmpId() { return empId; }
    public void setEmpId(long empId) { this.empId = empId; }

    public String getEmpName() { return empName; }
    public void setEmpName(String empName) { this.empName = empName; }

    public String getDesignation() { return designation; }
    public void setDesignation(String designation) { this.designation = designation; }

    public int getMonth() { return month; }
    public void setMonth(int month) { this.month = month; }

    public int getYear() { return year; }
    public void setYear(int year) { this.year = year; }

    public long getPresentDays() { return presentDays; }
    public void setPresentDays(long presentDays) { this.presentDays = presentDays; }
}
