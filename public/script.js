function getDatabaseHealth() {
    fetch("/health")
        .then(response => response.json())
        .then(data => {
            document.getElementById("databaseHealth").textContent =
                `API: ${data.status} | Database: ${data.database}`;
        })
        .catch(error => {
            document.getElementById("databaseHealth").textContent =
                `API connection failed: ${error}`;
        });
}

function loadRecords() {
    fetch("/records")
        .then(response => response.json())
        .then(data => {
            const recordList = document.getElementById("recordList");

            recordList.innerHTML = "";

            data.forEach(record => {
                const recordElement = document.createElement("div");

                recordElement.innerHTML = `
                    <h3>${record.title}</h3>
                    <p>${record.content}</p>
                    <small><b>Category:</b> ${record.category}</small>
                `;

                recordList.appendChild(recordElement);
            });
        })
        .catch(error => {
            console.error("Failed to load records:", error);
        });
}

getDatabaseHealth()
loadRecords();
