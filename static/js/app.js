/**
 * Employee Management System — Client-Side JavaScript
 * Handles:
 *  - Real-time client-side form validation mirroring Django server validators
 *  - Accessible delete confirmation modal (graceful fallback if JS disabled)
 *  - Auto-dismissible alert/toast messages
 *  - Responsive mobile sidebar toggle
 *  - Uppercase normalization & UX polish
 */

document.addEventListener("DOMContentLoaded", () => {
    initMobileSidebar();
    initAlerts();
    initDeleteModal();
    initUppercaseInputs();
    initEmployeeFormValidation();
    initAutoFilterSubmit();
});

/* ---------- Mobile Sidebar ---------- */
function initMobileSidebar() {
    const toggleBtn = document.getElementById("mobileMenuBtn");
    const sidebar = document.getElementById("sidebar");
    const overlay = document.getElementById("sidebarOverlay");

    if (!toggleBtn || !sidebar || !overlay) return;

    const closeSidebar = () => {
        sidebar.classList.remove("open");
        overlay.classList.remove("open");
    };

    toggleBtn.addEventListener("click", () => {
        sidebar.classList.toggle("open");
        overlay.classList.toggle("open");
    });

    overlay.addEventListener("click", closeSidebar);
    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") closeSidebar();
    });
}

/* ---------- Dismissible Alerts ---------- */
function initAlerts() {
    const alerts = document.querySelectorAll(".alert[data-alert]");
    alerts.forEach((alert) => {
        const closeBtn = alert.querySelector(".alert-close");
        const dismiss = () => {
            alert.style.opacity = "0";
            alert.style.transform = "translateY(-6px)";
            setTimeout(() => alert.remove(), 240);
        };

        if (closeBtn) {
            closeBtn.addEventListener("click", dismiss);
        }

        // Auto-dismiss success/info banners after 5.5 seconds
        if (alert.classList.contains("alert-success") || alert.classList.contains("alert-info")) {
            setTimeout(dismiss, 5500);
        }
    });
}

/* ---------- Accessible Delete Confirmation Modal ---------- */
function initDeleteModal() {
    const modal = document.getElementById("deleteModal");
    const modalForm = document.getElementById("deleteModalForm");
    const modalTargetName = document.getElementById("deleteModalTarget");
    const modalTargetHint = document.getElementById("deleteModalHint");
    const cancelBtn = document.getElementById("deleteModalCancel");

    if (!modal || !modalForm) return;

    const openModal = (actionUrl, label, hint) => {
        modalForm.setAttribute("action", actionUrl);
        if (modalTargetName) modalTargetName.textContent = label;
        if (modalTargetHint) {
            modalTargetHint.textContent =
                hint || "This action cannot be undone. All associated record data will be removed.";
        }
        modal.classList.add("open");
        modal.setAttribute("aria-hidden", "false");
        if (cancelBtn) cancelBtn.focus();
    };

    const closeModal = () => {
        modal.classList.remove("open");
        modal.setAttribute("aria-hidden", "true");
    };

    document.querySelectorAll("[data-delete-url]").forEach((trigger) => {
        trigger.addEventListener("click", (e) => {
            e.preventDefault();
            openModal(
                trigger.getAttribute("data-delete-url"),
                trigger.getAttribute("data-delete-name") || "this record",
                trigger.getAttribute("data-delete-hint") || ""
            );
        });
    });

    if (cancelBtn) cancelBtn.addEventListener("click", closeModal);
    modal.addEventListener("click", (e) => {
        if (e.target === modal) closeModal();
    });
    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && modal.classList.contains("open")) {
            closeModal();
        }
    });
}

/* ---------- Uppercase Auto-Formatting ---------- */
function initUppercaseInputs() {
    document.querySelectorAll('[data-uppercase="true"]').forEach((input) => {
        input.addEventListener("blur", () => {
            input.value = input.value.trim().toUpperCase();
        });
    });
}

/* ---------- Auto-Submit Filter Dropdowns ---------- */
function initAutoFilterSubmit() {
    const filterForm = document.getElementById("filterForm");
    if (!filterForm) return;

    filterForm.querySelectorAll("select[data-autosubmit='true']").forEach((select) => {
        select.addEventListener("change", () => filterForm.submit());
    });
}

/* ---------- Client-Side Employee Form Validation ---------- */
function initEmployeeFormValidation() {
    const form = document.getElementById("employeeForm");
    if (!form) return;

    const getErrorEl = (input) => {
        const wrapper = input.closest(".form-group");
        return wrapper ? wrapper.querySelector(".field-error[data-client-error]") : null;
    };

    const setFieldState = (input, message) => {
        const errEl = getErrorEl(input);
        if (message) {
            input.classList.add("is-invalid");
            input.classList.remove("is-valid");
            input.setAttribute("aria-invalid", "true");
            if (errEl) {
                errEl.textContent = message;
                errEl.classList.add("visible");
            }
            return false;
        }
        input.classList.remove("is-invalid");
        input.setAttribute("aria-invalid", "false");
        if (input.value.trim() !== "") {
            input.classList.add("is-valid");
        } else {
            input.classList.remove("is-valid");
        }
        if (errEl) {
            errEl.textContent = "";
            errEl.classList.remove("visible");
        }
        return true;
    };

    const validateField = (input) => {
        const value = input.value.trim();
        const rule = input.getAttribute("data-validate");

        if (input.required && !value) {
            return setFieldState(input, "This field is required.");
        }
        if (!value) {
            return setFieldState(input, "");
        }

        switch (rule) {
            case "employee_code": {
                if (!/^EMP-\d{4,6}$/i.test(value)) {
                    return setFieldState(
                        input,
                        "Use format EMP-XXXX (e.g., EMP-1009, 4 to 6 digits)."
                    );
                }
                break;
            }
            case "name": {
                if (value.length < (input.minLength || 1)) {
                    return setFieldState(input, `Must be at least ${input.minLength} characters.`);
                }
                if (!/^[A-Za-z][A-Za-z\s.'-]*$/.test(value)) {
                    return setFieldState(
                        input,
                        "Only letters, spaces, apostrophes, periods, and hyphens are allowed."
                    );
                }
                break;
            }
            case "email": {
                if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) {
                    return setFieldState(input, "Please enter a valid email address.");
                }
                break;
            }
            case "phone": {
                const digits = value.replace(/\D/g, "");
                if (!/^\+?[0-9\-\s()]{7,20}$/.test(value) || digits.length < 7 || digits.length > 15) {
                    return setFieldState(input, "Enter a valid phone number (7 to 15 digits).");
                }
                break;
            }
            case "salary": {
                const num = parseFloat(value);
                if (Number.isNaN(num) || num < 1000) {
                    return setFieldState(input, "Salary must be at least 1,000.00.");
                }
                if (num > 10000000) {
                    return setFieldState(input, "Salary cannot exceed 10,000,000.00.");
                }
                break;
            }
            case "dob": {
                const dob = new Date(value + "T00:00:00");
                const today = new Date();
                let age = today.getFullYear() - dob.getFullYear();
                const m = today.getMonth() - dob.getMonth();
                if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) age--;
                if (age < 18) {
                    return setFieldState(input, "Employee must be at least 18 years old.");
                }
                if (age > 100) {
                    return setFieldState(input, "Please enter a realistic date of birth.");
                }
                break;
            }
            case "hire_date": {
                const hire = new Date(value + "T00:00:00");
                const today = new Date();
                today.setHours(0, 0, 0, 0);
                if (hire > today) {
                    return setFieldState(input, "Hire date cannot be in the future.");
                }
                const dobInput = form.querySelector("[name='date_of_birth']");
                if (dobInput && dobInput.value) {
                    const dob = new Date(dobInput.value + "T00:00:00");
                    if (hire <= dob) {
                        return setFieldState(input, "Hire date must be after date of birth.");
                    }
                    let ageAtHire = hire.getFullYear() - dob.getFullYear();
                    const m = hire.getMonth() - dob.getMonth();
                    if (m < 0 || (m === 0 && hire.getDate() < dob.getDate())) ageAtHire--;
                    if (ageAtHire < 18) {
                        return setFieldState(
                            input,
                            "Employee must have been at least 18 years old when hired."
                        );
                    }
                }
                break;
            }
            default: {
                if (input.minLength > 0 && value.length < input.minLength) {
                    return setFieldState(
                        input,
                        `Must be at least ${input.minLength} characters.`
                    );
                }
            }
        }
        return setFieldState(input, "");
    };

    const inputs = form.querySelectorAll("input, select, textarea");
    inputs.forEach((input) => {
        if (input.type === "hidden") return;
        input.addEventListener("blur", () => validateField(input));
        input.addEventListener("input", () => {
            if (input.classList.contains("is-invalid")) {
                validateField(input);
            }
        });
    });

    form.addEventListener("submit", (e) => {
        let firstInvalid = null;
        inputs.forEach((input) => {
            if (input.type === "hidden") return;
            const ok = validateField(input);
            if (!ok && !firstInvalid) {
                firstInvalid = input;
            }
        });

        if (firstInvalid) {
            e.preventDefault();
            firstInvalid.focus();
            firstInvalid.scrollIntoView({ behavior: "smooth", block: "center" });
        }
    });
}
