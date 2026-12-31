package com.abes.hrmspayroll.service;

import com.abes.hrmspayroll.model.Payroll;
import com.abes.hrmspayroll.model.SalaryStructure;
import com.abes.hrmspayroll.repository.PayrollRepository;
import com.abes.hrmspayroll.repository.SalaryStructureRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class PayrollServiceTest {

    private static final long EMPLOYEE_ID = 101L;

    @Mock
    private SalaryStructureRepository salaryStructureRepository;

    @Mock
    private PayrollRepository payrollRepository;

    @InjectMocks
    private PayrollService payrollService;

    private SalaryStructure structure;

    @BeforeEach
    void setUp() {
        structure = new SalaryStructure();
        structure.setEmployeeId(EMPLOYEE_ID);
        structure.setBasicSalary(30000);
        structure.setHra(10000);
        structure.setOtherAllowance(5000);
        structure.setPf(1800);
        structure.setEsi(500);
    }

    private void givenStructure() {
        when(salaryStructureRepository.findById(EMPLOYEE_ID)).thenReturn(Optional.of(structure));
        when(payrollRepository.findFirstByEmployeeIdAndMonthAndYearOrderByIdDesc(anyLong(), anyInt(), anyInt()))
            .thenReturn(Optional.empty());
        when(payrollRepository.save(any(Payroll.class))).thenAnswer(inv -> inv.getArgument(0));
    }

    @Test
    void fullAttendanceProratesGrossAndDeductionsFully() {
        givenStructure();

        Payroll payroll = payrollService.calculateSalary(EMPLOYEE_ID, 12, 2026, 20, 20);

        assertEquals(20, payroll.getPresentDays());
        assertEquals(0, payroll.getAbsentDays());
        assertEquals(45000.0, payroll.getGrossSalary(), 0.001);
        assertEquals(0.0, payroll.getAbsentDeduction(), 0.001);
        assertEquals(1800.0, payroll.getPf(), 0.001);
        assertEquals(500.0, payroll.getEsi(), 0.001);
        assertEquals(42700.0, payroll.getNetSalary(), 0.001);
    }

    @Test
    void partialAttendanceProratesGrossPfAndEsiWithoutDoubleDeduction() {
        givenStructure();

        Payroll payroll = payrollService.calculateSalary(EMPLOYEE_ID, 12, 2026, 20, 15);

        assertEquals(15, payroll.getPresentDays());
        assertEquals(5, payroll.getAbsentDays());
        assertEquals(33750.0, payroll.getGrossSalary(), 0.001);
        assertEquals(0.0, payroll.getAbsentDeduction(), 0.001);
        assertEquals(1350.0, payroll.getPf(), 0.001);
        assertEquals(375.0, payroll.getEsi(), 0.001);
        assertEquals(32025.0, payroll.getNetSalary(), 0.001);
        // earnedGross - PF - ESI, with no second absent-day deduction
        assertEquals(payroll.getGrossSalary() - payroll.getPf() - payroll.getEsi(),
            payroll.getNetSalary(), 0.001);
    }

    @Test
    void zeroAttendanceGivesZeroSalary() {
        givenStructure();

        Payroll payroll = payrollService.calculateSalary(EMPLOYEE_ID, 12, 2026, 20, 0);

        assertEquals(0, payroll.getPresentDays());
        assertEquals(20, payroll.getAbsentDays());
        assertEquals(0.0, payroll.getGrossSalary(), 0.001);
        assertEquals(0.0, payroll.getAbsentDeduction(), 0.001);
        assertEquals(0.0, payroll.getPf(), 0.001);
        assertEquals(0.0, payroll.getEsi(), 0.001);
        assertEquals(0.0, payroll.getNetSalary(), 0.001);
    }

    @Test
    void workingDaysMustBeGreaterThanZero() {
        IllegalArgumentException ex = assertThrows(IllegalArgumentException.class,
            () -> payrollService.calculateSalary(EMPLOYEE_ID, 12, 2026, 0, 0));
        assertTrue(ex.getMessage().contains("Working days"));

        assertThrows(IllegalArgumentException.class,
            () -> payrollService.calculateSalary(EMPLOYEE_ID, 12, 2026, -5, 0));
    }

    @Test
    void presentDaysCannotExceedWorkingDays() {
        IllegalArgumentException ex = assertThrows(IllegalArgumentException.class,
            () -> payrollService.calculateSalary(EMPLOYEE_ID, 12, 2026, 20, 21));
        assertTrue(ex.getMessage().contains("Present days cannot exceed"));
    }

    @Test
    void presentDaysCannotBeNegative() {
        assertThrows(IllegalArgumentException.class,
            () -> payrollService.calculateSalary(EMPLOYEE_ID, 12, 2026, 20, -1));
    }

    @Test
    void salaryComponentsCannotBeNegative() {
        structure.setBasicSalary(-1);
        when(salaryStructureRepository.findById(EMPLOYEE_ID)).thenReturn(Optional.of(structure));

        IllegalArgumentException ex = assertThrows(IllegalArgumentException.class,
            () -> payrollService.calculateSalary(EMPLOYEE_ID, 12, 2026, 20, 20));
        assertTrue(ex.getMessage().contains("Basic salary"));
    }

    @Test
    void pfAndEsiCannotBeNegative() {
        structure.setPf(-100);
        when(salaryStructureRepository.findById(EMPLOYEE_ID)).thenReturn(Optional.of(structure));
        assertThrows(IllegalArgumentException.class,
            () -> payrollService.calculateSalary(EMPLOYEE_ID, 12, 2026, 20, 20));

        structure.setPf(0);
        structure.setEsi(-50);
        assertThrows(IllegalArgumentException.class,
            () -> payrollService.calculateSalary(EMPLOYEE_ID, 12, 2026, 20, 20));
    }

    @Test
    void saveStructureRejectsNegativeValues() {
        SalaryStructure bad = new SalaryStructure();
        bad.setEmployeeId(EMPLOYEE_ID);
        bad.setOtherAllowance(-1);

        assertThrows(IllegalArgumentException.class, () -> payrollService.saveStructure(bad));
        verify(salaryStructureRepository, never()).save(any());
    }

    @Test
    void netSalaryCannotBeNegative() {
        structure.setPf(50000);
        when(salaryStructureRepository.findById(EMPLOYEE_ID)).thenReturn(Optional.of(structure));

        IllegalArgumentException ex = assertThrows(IllegalArgumentException.class,
            () -> payrollService.calculateSalary(EMPLOYEE_ID, 12, 2026, 20, 20));
        assertTrue(ex.getMessage().contains("Net salary"));
    }

    @Test
    void recalculationUpdatesExistingEmployeeMonthRecord() {
        Payroll existing = new Payroll();
        existing.setId(7L);
        existing.setEmployeeId(EMPLOYEE_ID);
        existing.setMonth(12);
        existing.setYear(2026);
        existing.setGrossSalary(45000.0);
        existing.setAbsentDeduction(29939.13);
        existing.setPf(1800.0);
        existing.setEsi(500.0);
        existing.setNetSalary(12760.87);

        when(salaryStructureRepository.findById(EMPLOYEE_ID)).thenReturn(Optional.of(structure));
        when(payrollRepository.findFirstByEmployeeIdAndMonthAndYearOrderByIdDesc(EMPLOYEE_ID, 12, 2026))
            .thenReturn(Optional.of(existing));
        when(payrollRepository.save(any(Payroll.class))).thenAnswer(inv -> inv.getArgument(0));

        Payroll result = payrollService.calculateSalary(EMPLOYEE_ID, 12, 2026, 20, 15);

        assertEquals(7L, result.getId());
        assertEquals(45000.0 - 33750.0, 45000.0 - result.getGrossSalary(), 0.001);
        assertEquals(33750.0, result.getGrossSalary(), 0.001);
        assertEquals(0.0, result.getAbsentDeduction(), 0.001);
        assertEquals(1350.0, result.getPf(), 0.001);
        assertEquals(375.0, result.getEsi(), 0.001);
        assertEquals(32025.0, result.getNetSalary(), 0.001);
        verify(payrollRepository, times(1)).save(existing);
    }
}
