-- ============================================================================
-- Employee Management System — MySQL 8+ Schema, Constraints, Seed Data & Queries
-- Run with: mysql -u root -p < sql/schema_and_seed.sql
-- ============================================================================

CREATE DATABASE IF NOT EXISTS employee_management_db
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE employee_management_db;

-- Departments Table
CREATE TABLE IF NOT EXISTS departments (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(80) NOT NULL UNIQUE,
    code VARCHAR(10) NOT NULL UNIQUE,
    description TEXT NOT NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Employees Table
CREATE TABLE IF NOT EXISTS employees (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    employee_code VARCHAR(12) NOT NULL UNIQUE,
    first_name VARCHAR(60) NOT NULL,
    last_name VARCHAR(60) NOT NULL,
    email VARCHAR(120) NOT NULL UNIQUE,
    phone VARCHAR(20) NOT NULL,
    department_id BIGINT NOT NULL,
    job_title VARCHAR(100) NOT NULL,
    employment_type VARCHAR(20) NOT NULL DEFAULT 'Full-Time',
    salary DECIMAL(12, 2) NOT NULL,
    date_of_birth DATE NULL,
    hire_date DATE NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'Active',
    address TEXT NOT NULL,
    emergency_contact VARCHAR(100) NOT NULL DEFAULT '',
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    CONSTRAINT fk_employees_department
        FOREIGN KEY (department_id) REFERENCES departments(id)
        ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT chk_employee_salary_min CHECK (salary >= 1000.00 AND salary <= 10000000.00),
    CONSTRAINT chk_employee_status CHECK (status IN ('Active', 'On Leave', 'Inactive')),
    CONSTRAINT chk_employment_type CHECK (employment_type IN ('Full-Time', 'Part-Time', 'Contract', 'Intern')),
    INDEX idx_emp_name (last_name, first_name),
    INDEX idx_emp_dept_status (department_id, status),
    INDEX idx_emp_hire_date (hire_date),
    INDEX idx_emp_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Seed Departments
INSERT IGNORE INTO departments (code, name, description) VALUES
    ('ENG', 'Engineering', 'Software development, architecture, and platform reliability.'),
    ('PRD', 'Product', 'Product strategy, UX research, and roadmap execution.'),
    ('HR',  'Human Resources', 'Talent acquisition, onboarding, and employee culture.'),
    ('FIN', 'Finance', 'Accounting, payroll, budgeting, and compliance.'),
    ('MKT', 'Marketing', 'Brand communications, growth, and demand generation.'),
    ('OPS', 'Operations', 'Business operations, vendor management, and facilities.');

-- Seed Sample Employees
INSERT IGNORE INTO employees
    (employee_code, first_name, last_name, email, phone, department_id, job_title, employment_type, salary, date_of_birth, hire_date, status, address, emergency_contact)
VALUES
    ('EMP-1001', 'Aarav', 'Mehta', 'aarav.mehta@company.com', '+91 98765 11001', (SELECT id FROM departments WHERE code='ENG'), 'Principal Software Engineer', 'Full-Time', 145000.00, '1990-04-15', '2020-06-01', 'Active', '42 Residency Road, Bengaluru, KA 560025', 'Neha Mehta (+91 98765 11099)'),
    ('EMP-1002', 'Priya', 'Sharma', 'priya.sharma@company.com', '+91 98765 11002', (SELECT id FROM departments WHERE code='ENG'), 'Senior Backend Developer', 'Full-Time', 118000.00, '1993-09-22', '2021-09-13', 'Active', '18 Indiranagar 100ft Rd, Bengaluru, KA 560038', 'Rajesh Sharma (+91 98765 11088)'),
    ('EMP-1003', 'Rohan', 'Kulkarni', 'rohan.kulkarni@company.com', '+91 98765 11003', (SELECT id FROM departments WHERE code='PRD'), 'Senior Product Manager', 'Full-Time', 126000.00, '1991-01-08', '2022-01-10', 'Active', '77 Koregaon Park, Pune, MH 411001', 'Meera Kulkarni (+91 98765 11077)'),
    ('EMP-1004', 'Ananya', 'Nair', 'ananya.nair@company.com', '+91 98765 11004', (SELECT id FROM departments WHERE code='HR'), 'HR Business Partner', 'Full-Time', 88000.00, '1994-07-30', '2022-08-01', 'On Leave', '12 Marine Drive, Kochi, KL 682031', 'Vikram Nair (+91 98765 11066)'),
    ('EMP-1005', 'Daniel', 'Brooks', 'daniel.brooks@company.com', '+1 415 555 0145', (SELECT id FROM departments WHERE code='FIN'), 'Financial Controller', 'Full-Time', 132000.00, '1988-11-19', '2019-03-04', 'Active', '500 Howard St, San Francisco, CA 94105', 'Clara Brooks (+1 415 555 0198)'),
    ('EMP-1006', 'Kavya', 'Reddy', 'kavya.reddy@company.com', '+91 98765 11006', (SELECT id FROM departments WHERE code='MKT'), 'Growth Marketing Lead', 'Full-Time', 96000.00, '1995-03-12', '2023-02-20', 'Active', '9 Jubilee Hills, Hyderabad, TS 500033', 'Srinivas Reddy (+91 98765 11055)'),
    ('EMP-1007', 'Marcus', 'Chen', 'marcus.chen@company.com', '+1 650 555 0182', (SELECT id FROM departments WHERE code='ENG'), 'QA Automation Consultant', 'Contract', 92000.00, '1992-06-25', '2024-05-06', 'Active', '240 Castro St, Mountain View, CA 94041', 'Lin Chen (+1 650 555 0171)'),
    ('EMP-1008', 'Sneha', 'Verma', 'sneha.verma@company.com', '+91 98765 11008', (SELECT id FROM departments WHERE code='OPS'), 'Operations Coordinator', 'Part-Time', 54000.00, '1997-12-03', '2023-10-02', 'Inactive', '64 Connaught Place, New Delhi, DL 110001', 'Amit Verma (+91 98765 11044)');

-- Useful Reporting View: Department Payroll Summary
CREATE OR REPLACE VIEW vw_department_payroll_summary AS
SELECT
    d.id AS department_id,
    d.code AS department_code,
    d.name AS department_name,
    COUNT(e.id) AS employee_count,
    COALESCE(SUM(CASE WHEN e.status = 'Active' THEN 1 ELSE 0 END), 0) AS active_count,
    COALESCE(AVG(e.salary), 0.00) AS average_salary,
    COALESCE(SUM(e.salary), 0.00) AS total_payroll
FROM departments d
LEFT JOIN employees e ON e.department_id = d.id
GROUP BY d.id, d.code, d.name
ORDER BY total_payroll DESC;

-- Attendance Records Table
CREATE TABLE IF NOT EXISTS attendance_records (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    employee_id BIGINT NOT NULL,
    date DATE NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'Present',
    check_in TIME NULL,
    check_out TIME NULL,
    notes VARCHAR(255) NOT NULL DEFAULT '',
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    CONSTRAINT fk_attendance_employee
        FOREIGN KEY (employee_id) REFERENCES employees(id)
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT uniq_employee_attendance_date UNIQUE (employee_id, date),
    CONSTRAINT chk_attendance_status CHECK (status IN ('Present', 'Remote', 'Late', 'Half Day', 'Absent')),
    INDEX idx_att_date (date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Leave Requests Table
CREATE TABLE IF NOT EXISTS leave_requests (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    employee_id BIGINT NOT NULL,
    leave_type VARCHAR(20) NOT NULL DEFAULT 'Annual',
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    reason TEXT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'Pending',
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    CONSTRAINT fk_leave_employee
        FOREIGN KEY (employee_id) REFERENCES employees(id)
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT chk_leave_dates CHECK (end_date >= start_date),
    CONSTRAINT chk_leave_status CHECK (status IN ('Pending', 'Approved', 'Rejected')),
    INDEX idx_leave_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
