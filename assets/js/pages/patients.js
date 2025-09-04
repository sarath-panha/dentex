$(document).ready(function () {
  // --- DATATABLES INITIALIZATION ---
  const patientsTable = $("#patientsTable").DataTable({
    processing: true,
    serverSide: true,
    ajax: {
      url: "https://dentex.wuaze.com/api/patients.php",
      type: "GET",
      data: { action: "fetchAll" },
      dataType: "json",
      error: function (xhr, error, thrown) {
        console.error("DataTables Error:", error, thrown);
        showToast("An error occurred while fetching patient data.", "danger");
      },
    },
    columns: [
      { data: "patient_id" },
      {
        data: null,
        render: function (data, type, row) {
          return `${row.first_name} ${row.last_name}`;
        },
      },
      { data: "date_of_birth" },
      { data: "gender" },
      { data: "phone" },
      { data: "email" },
      { data: "status" },
      {
        data: null,
        orderable: false,
        searchable: false,
        render: function (data, type, row) {
          return `
                  <button class="w-32-px h-32-px bg-warning-focus text-warning-main rounded-circle d-inline-flex align-items-center justify-content-center edit-btn" data-id="${row.patient_id}">
                      <i class="fas fa-edit"></i>
                  </button>
                  <button class="w-32-px h-32-px bg-danger-focus text-danger-main rounded-circle d-inline-flex align-items-center justify-content-center delete-btn" data-id="${row.patient_id}">
                      <i class="fas fa-trash"></i>
                  </button>
                `;
        },
      },
    ],
    responsive: true,
    language: {
      emptyTable: "No patients found.",
      zeroRecords: "No matching patients found.",
    },
  });

  // --- TOAST NOTIFICATION HANDLING ---
  const toastElement = document.getElementById("liveToast");
  const toast = new bootstrap.Toast(toastElement);

  function showToast(message, type = "success") {
    const toastBody = $("#toast-body");
    const toastHeader = $(".toast-header");
    const toastIcon = toastHeader.find("i");
    toastBody.text(message);
    toastHeader.removeClass("bg-success bg-danger text-white");
    toastIcon.removeClass("fa-check-circle fa-exclamation-triangle");
    if (type === "success") {
      toastHeader.addClass("bg-success text-white");
      toastIcon.addClass("fa-check-circle");
    } else {
      toastHeader.addClass("bg-danger text-white");
      toastIcon.addClass("fa-exclamation-triangle");
    }
    toast.show();
  }

  // --- DYNAMIC FORM LOGIC ---

  // Function to load patient categories into the select dropdown
  function loadPatientCategories() {
    const categorySelect = $("#categoryId");
    $.ajax({
      url: "https://dentex.wuaze.com/api/patient_categories.php",
      type: "GET",
      dataType: "json",
      success: function (categories) {
        categorySelect
          .empty()
          .append('<option value="">Select a Category</option>');
        categories.forEach(function (category) {
          categorySelect.append(
            `<option value="${category.category_id}">${category.category_name}</option>`
          );
        });
      },
      error: function () {
        categorySelect
          .empty()
          .append('<option value="">Could not load categories</option>');
        showToast("Failed to load patient categories.", "danger");
      },
    });
  }

  // Load categories when the page is ready
  loadPatientCategories();

  // Event listener for Date of Birth change
  $("#dateOfBirth").on("change", function () {
    const dob = $(this).val();
    if (dob) {
      const birthDate = new Date(dob);
      const today = new Date();
      let age = today.getFullYear() - birthDate.getFullYear();
      const m = today.getMonth() - birthDate.getMonth();
      if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
        age--;
      }
      $("#age").val(age);
    } else {
      $("#age").val("");
    }
  });

  // Event listener for Age change
  $("#age").on("change", function () {
    const age = $(this).val();
    if (age && age >= 0) {
      const today = new Date();
      const birthYear = today.getFullYear() - age;
      // Pad month and day with leading zero if needed
      const month = String(today.getMonth() + 1).padStart(2, "0");
      const day = String(today.getDate()).padStart(2, "0");
      const birthDate = `${birthYear}-${month}-${day}`;
      $("#dateOfBirth").val(birthDate);
    } else {
      $("#dateOfBirth").val("");
    }
  });

  // --- MODAL AND FORM HANDLING ---
  const patientModal = new bootstrap.Modal(
    document.getElementById("patientModal")
  );
  const patientForm = $("#patientForm");
  const modalTitle = $("#patientModalLabel");
  const saveButton = $("#savePatientBtn");

  function resetModal() {
    patientForm[0].reset();
    $("#patientId").val("");
    modalTitle.text("Add New Patient");
    saveButton.text("Save Patient");
    patientForm.find(".is-invalid").removeClass("is-invalid");
  }

  $("#addPatientBtn").on("click", function () {
    resetModal();
    patientModal.show();
  });

  patientForm.on("submit", function (e) {
    e.preventDefault();
    const patientId = $("#patientId").val();
    const url = patientId
      ? `https://dentex.wuaze.com/api/patients.php?id=${patientId}`
      : "https://dentex.wuaze.com/api/patients.php";
    const method = patientId ? "PUT" : "POST";
    const formData = $(this)
      .serializeArray()
      .reduce(function (obj, item) {
        obj[item.name] = item.value;
        return obj;
      }, {});
    delete formData.age; // Remove age field as it's not in the DB
    formData.action = patientId ? "update" : "create";

    $.ajax({
      url: url,
      type: method,
      contentType: "application/json",
      data: JSON.stringify(formData),
      dataType: "json",
      success: function (response) {
        showToast(response.message, "success");
        patientModal.hide();
        patientsTable.ajax.reload();
      },
      error: function (xhr) {
        const errorResponse = xhr.responseJSON;
        const message = errorResponse
          ? errorResponse.message
          : "An unknown error occurred.";
        showToast(message, "danger");
        if (errorResponse && errorResponse.errors) {
          displayValidationErrors(errorResponse.errors);
        }
      },
    });
  });

  // --- EDIT PATIENT ---
  $("#patientsTable tbody").on("click", ".edit-btn", function () {
    const patientId = $(this).data("id");
    $.ajax({
      url: `https://dentex.wuaze.com/api/patients.php?id=${patientId}`,
      type: "GET",
      data: { action: "fetchOne" },
      dataType: "json",
      success: function (patient) {
        resetModal();
        modalTitle.text("Edit Patient");
        saveButton.text("Update Patient");

        $("#patientId").val(patient.patient_id);
        $("#firstName").val(patient.first_name);
        $("#lastName").val(patient.last_name);
        $("#dateOfBirth").val(patient.date_of_birth).trigger("change"); // Trigger change to calc age
        $("#gender").val(patient.gender);
        $("#phone").val(patient.phone);
        $("#email").val(patient.email);
        $("#address").val(patient.address);
        $("#categoryId").val(patient.category_id);
        $("#status").val(patient.status);

        patientModal.show();
      },
      error: function () {
        showToast("Error: Could not fetch patient details.", "danger");
      },
    });
  });

  // --- DELETE PATIENT ---
  $("#patientsTable tbody").on("click", ".delete-btn", function () {
    const patientId = $(this).data("id");
    if (confirm("Are you sure you want to delete this patient?")) {
      $.ajax({
        url: `https://dentex.wuaze.com/api/patients.php?id=${patientId}`,
        type: "DELETE",
        contentType: "application/json",
        data: JSON.stringify({ action: "delete" }),
        dataType: "json",
        success: function (response) {
          showToast(response.message, "success");
          patientsTable.ajax.reload();
        },
        error: function (xhr) {
          const errorResponse = xhr.responseJSON;
          const message = errorResponse
            ? errorResponse.message
            : "Could not delete patient.";
          showToast(message, "danger");
        },
      });
    }
  });

  function displayValidationErrors(errors) {
    $(".is-invalid").removeClass("is-invalid");
    $(".invalid-feedback").remove();
    $.each(errors, function (key, value) {
      const field = $(`#${key}, [name="${key}"]`);
      field.addClass("is-invalid");
      field.after(`<div class="invalid-feedback">${value}</div>`);
    });
  }
});
