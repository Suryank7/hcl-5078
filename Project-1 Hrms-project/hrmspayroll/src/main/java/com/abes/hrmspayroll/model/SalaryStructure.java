package com.abes.hrmspayroll.model;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "salary_structure")
public class SalaryStructure {

    @Id
    private Long employeeId;
    private double basicSalary;
    private double hra;
    private double otherAllowance;
    private double pf;
    private double esi;

    public Long getEmployeeId() { return employeeId; }
    public void setEmployeeId(Long employeeId) { this.employeeId = employeeId; }

    public double getBasicSalary() { return basicSalary; }
    public void setBasicSalary(double basicSalary) { this.basicSalary = basicSalary; }

    public double getHra() { return hra; }
    public void setHra(double hra) { this.hra = hra; }

    public double getOtherAllowance() { return otherAllowance; }
    public void setOtherAllowance(double otherAllowance) { this.otherAllowance = otherAllowance; }

    public double getPf() { return pf; }
    public void setPf(double pf) { this.pf = pf; }

    public double getEsi() { return esi; }
    public void setEsi(double esi) { this.esi = esi; }
}
