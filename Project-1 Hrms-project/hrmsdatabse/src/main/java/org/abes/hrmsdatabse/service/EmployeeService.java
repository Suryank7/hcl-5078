
package org.abes.hrmsdatabse.service;

import java.util.List;

import org.abes.hrmsdatabse.model.Employee;
import org.abes.hrmsdatabse.repository.AttendanceRepository;
import org.abes.hrmsdatabse.repository.EmployeeRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class EmployeeService {

    private final EmployeeRepository employeeRepository;
    private final AttendanceRepository attendanceRepository;

    public EmployeeService(
            EmployeeRepository employeeRepository,
            AttendanceRepository attendanceRepository) {
        this.employeeRepository = employeeRepository;
        this.attendanceRepository = attendanceRepository;
    }

    // Register a new employee

    public String createNewEmployee(Employee emp) {

        if (emp == null) {
            return "Employee details are required";
        }

        if (emp.getEmpId() == null) {
            return "Employee ID is required";
        }

        if (emp.getPassword() == null ||
                emp.getPassword().isBlank()) {
            return "A password is required to register an employee";
        }

        if (employeeRepository.existsById(emp.getEmpId())) {
            return "Employee ID already exists: " + emp.getEmpId();
        }

        if (emp.getEmail() != null &&
                employeeRepository.existsByEmail(emp.getEmail())) {
            return "Email is already registered";
        }

        emp.setPasswordHash(PasswordHasher.hash(emp.getPassword()));

        emp.setPassword(null);

        employeeRepository.save(emp);

        return "Employee is added successfully";
    }

    // Authenticate employee

    public Employee authenticate(long empId, String password) {

        if (password == null || password.isBlank()) {
            return null;
        }

        Employee employee =
                employeeRepository.findById(empId).orElse(null);

        if (employee == null ||
                !PasswordHasher.matches(
                        password,
                        employee.getPasswordHash())) {
            return null;
        }

        return employee;
    }

    // Verify employee email

    public boolean verification(Employee emp) {

        if (emp == null || emp.getEmail() == null) {
            return false;
        }

        return employeeRepository.existsByEmail(emp.getEmail());
    }

    // Get all employees

    public List<Employee> getAllEmployees() {
        return employeeRepository.findAll();
    }

    // Find employee by ID

    public Employee getEmployeeById(long empId) {
        return employeeRepository.findById(empId).orElse(null);
    }

    // Delete employee by ID

    @Transactional
    public String deleteEmployeeById(long empId) {

        if (employeeRepository.existsById(empId)) {
            attendanceRepository.deleteByEmployee_EmpId(empId);
            employeeRepository.deleteById(empId);
            return "Employee deleted successfully";
        }

        return "Employee is not registered with id " + empId;
    }

    // Update employee

    public String updateEmployeeById(
            long empId,
            Employee updatedEmp) {

        if (updatedEmp == null) {
            return "Updated employee details are required";
        }

        Employee existingEmp =
                employeeRepository.findById(empId).orElse(null);

        if (existingEmp == null) {
            return "Employee is not registered with id " + empId;
        }

        existingEmp.setEmpName(updatedEmp.getEmpName());
        existingEmp.setStack(updatedEmp.getStack());
        existingEmp.setDesignation(updatedEmp.getDesignation());
        existingEmp.setEmail(updatedEmp.getEmail());

        employeeRepository.save(existingEmp);

        return "Employee updated successfully";
    }
}



//package org.abes.hrmsdatabse.service;
//
//import java.util.List;
//
//import org.abes.hrmsdatabse.model.Employee;
//import org.abes.hrmsdatabse.repository.EmployeeRepository;
//import org.springframework.beans.factory.annotation.Autowired;
//import org.springframework.stereotype.Service;
//
//@Service
//public class EmployeeService {
//
//    @Autowired
//    private EmployeeRepository employeeRepository;
//
//    // Register a new employee
//    public String createnewEmployee(Employee emp) {
//        if (emp == null || emp.getPassword() == null || emp.getPassword().isBlank()) {
//            return "A password is required to register an employee";
//        }
//        if (employeeRepository.existsById(emp.getEmpId())) {
//            return "Employee ID already exists: " + emp.getEmpId();
//        }
//
//        emp.setPasswordHash(PasswordHasher.hash(emp.getPassword()));
//        emp.setPassword(null);
//        employeeRepository.save(emp);
//        return "Employee is added successfully";
//    }
//
//    public Employee authenticate(long admissionNo, String password) {
//        Employee employee = employeeRepository.findById(admissionNo).orElse(null);
//        if (employee == null || !PasswordHasher.matches(password, employee.getPasswordHash())) {
//            return null;
//        }
//        return employee;
//    }
//
//    // Get all employees
//    public List<Employee> getAllEmployees() {
//        return employeeRepository.findAll();
//    }
//
//    // Find employee by ID
//    public Employee getEmployeeById(long empid) {
//        return employeeRepository.findById(empid).orElse(null);
//    }
//
//    // Delete employee by ID
//    public String deleteEmployeeById(long empid) {
//        if (employeeRepository.existsById(empid)) {
//            employeeRepository.deleteById(empid);
//            return "Employee deleted successfully";
//        }
//
//        return "Employee is not registered with id " + empid;
//    }
//
//    // Update employee
//    public String updateEmployeeById(long empid, Employee updatedEmp) {
//        Employee existingEmp =
//                employeeRepository.findById(empid).orElse(null);
//
//        if (existingEmp == null) {
//            return "Employee is not registered with id " + empid;
//        }
//
//        existingEmp.setEmpName(updatedEmp.getEmpName());
//        existingEmp.setStack(updatedEmp.getStack());
//        existingEmp.setDesignation(updatedEmp.getDesignation());
//
//        employeeRepository.save(existingEmp);
//
//        return "Employee updated successfully";
//    }
//}

//package org.abes.hrmsdatabse.service;
//
//import org.abes.hrmsdatabse.model.Employee;
//import org.abes.hrmsdatabse.repository.EmployeeRepository;
//import org.springframework.beans.factory.annotation.Autowired;
//import org.springframework.stereotype.Service;
//
//@Service
//public class EmployeeService {
//    @Autowired
//    private EmployeeRepository employeeRepository;
//
//    public String createNewEmployee(Employee newEmp){
////        Employee emp1=new Employee(200l,"Ram","Java FSD","developer","djkjk","ghgh");
//        employeeRepository.save(newEmp);
//           return "Employee is addedd successfully";
//    }
//
//    public Employee getEmployeeById(long empid){
//        return  employeeRepository.findById(empid).orElse(null);
//    }
//
//
//}
