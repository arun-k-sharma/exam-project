
document.addEventListener("DOMContentLoaded", () => {

    // Elements
    const searchInput = document.getElementById("studentSearchInput");
    const tableBody = document.getElementById("studentsTableBody");
    const visibleCount = document.getElementById("visibleStudentCount");
    const noResults = document.getElementById("noSearchResults");

    // Live student search
    if (searchInput && tableBody) {

        const studentRows = tableBody.querySelectorAll(".student-row");

        searchInput.addEventListener("input", function () {

            const searchValue = this.value.toLowerCase().trim();
            let count = 0;

            studentRows.forEach(row => {

                const rowText = row.textContent.toLowerCase();
                const matches = rowText.includes(searchValue);

                row.style.display = matches ? "" : "none";

                if (matches) {
                    count++;
                }
            });

            if (visibleCount) {
                visibleCount.textContent = count;
            }

            if (noResults) {
                noResults.style.display = count === 0 ? "" : "none";
            }
        });
    }

    // Deactivate / Restore confirmation
    const statusForms = document.querySelectorAll(".student-status-form");

    statusForms.forEach(form => {

        form.addEventListener("submit", function (event) {

            const message = this.dataset.confirm;

            if (!confirm(message)) {
                event.preventDefault();
            }
        });
    });

});
