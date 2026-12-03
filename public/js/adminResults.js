
const studentSearch = document.getElementById("studentSearch");
const examFilter = document.getElementById("examFilter");
const scoreSort = document.getElementById("scoreSort");
const resetFilters = document.getElementById("resetFilters");
const resultsCount = document.getElementById("resultsCount");
const resultsTable = document.querySelector(".results-table");

if (resultsTable) {
  const tbody = resultsTable.querySelector("tbody");

  const rows = Array.from(
    tbody.querySelectorAll(".result-row")
  );

  function filterResults() {
    const searchValue = studentSearch.value.toLowerCase().trim();
    const selectedExam = examFilter.value;

    let visibleRows = [];

    rows.forEach(row => {
      const student = row.dataset.student;
      const exam = row.dataset.exam;

      const matchesSearch = student.includes(searchValue);
      const matchesExam = !selectedExam || exam === selectedExam;

      const isVisible = matchesSearch && matchesExam;

      row.style.display = isVisible ? "" : "none";

      if (isVisible) {
        visibleRows.push(row);
      }
    });

    const sortValue = scoreSort.value;

    visibleRows.sort((a, b) => {
      if (sortValue === "highest" || sortValue === "lowest") {
        const scoreA = Number(a.dataset.total) > 0
          ? Number(a.dataset.score) / Number(a.dataset.total)
          : 0;

        const scoreB = Number(b.dataset.total) > 0
          ? Number(b.dataset.score) / Number(b.dataset.total)
          : 0;

        return sortValue === "highest"
          ? scoreB - scoreA
          : scoreA - scoreB;
      }

      return Number(b.dataset.date) - Number(a.dataset.date);
    });

    visibleRows.forEach(row => tbody.appendChild(row));

    resultsCount.textContent =
      `Showing ${visibleRows.length} of ${rows.length} results`;
  }

  studentSearch.addEventListener("input", filterResults);
  examFilter.addEventListener("change", filterResults);
  scoreSort.addEventListener("change", filterResults);

  resetFilters.addEventListener("click", () => {
    studentSearch.value = "";
    examFilter.value = "";
    scoreSort.value = "newest";

    filterResults();
  });

  filterResults();
}
