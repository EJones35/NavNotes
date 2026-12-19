let recordToDelete = null;
let recordToEdit = null;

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

async function getAuthDetails()
  const response = await fetch("/auth/me");

  if (!response.ok) {
    return false;
  }

  const data = await response.json();

return data

async function checkAuthentication() {
  const data = getAuthDetails();

  return data.authenticated;
}

async function getSignedInName() {
  const data = getAuthDetails();

  return data.name;
}

async function getSignedInEmail() {
  const data = getAuthDetails();

  return data.email;
}

function loadRecords() {
    fetch("/records")
        .then(response => response.json())
        .then(data => {
            const recordList = document.getElementById("recordList");

            if (data.length === 0) {
                recordList.innerHTML = "No records found.";
                return;
            }

            recordList.innerHTML = "";

            data.forEach(record => {
                const recordElement = document.createElement("div");

                const deleteButton = document.createElement("button");
                deleteButton.textContent = "Delete";
                
                deleteButton.addEventListener("click", () => {
                    recordToDelete = record.id;
                
                    document.getElementById("deleteMessage").innerHTML =
                        `Are you sure you want to delete <b>${record.title}</b>?`;
                
                    document.getElementById("deleteDialog").showModal();
                });

                const editButton = document.createElement("button");
                editButton.textContent = "Edit";
                
                editButton.addEventListener("click", () => {
                    recordToEdit = record.id;

                    document.getElementById("editTitle").value = record.title;
                    document.getElementById("editCategory").value = record.category;
                    document.getElementById("editContent").value = record.content;
                    
                    document.getElementById("editDialog").showModal();
                });

                recordElement.innerHTML = `
                    <h3>${record.title}</h3>
                    <p id="category">${record.category}</p>
                    <p>${record.content}</p>
                `;
                
                recordElement.appendChild(deleteButton);
                recordElement.appendChild(editButton);
                recordList.appendChild(recordElement);
            });
        })
        .catch(error => {
            console.error("Failed to load records:", error);
        });
}

function deleteRecord(id) {
    fetch(`/records/${id}`, {
        method: "DELETE"
    })
    .then(response => {
        if (!response.ok) {
            throw new Error("Failed to delete record.");
        }

        return response.json();
    })
    .then(data => {
        console.log(data);
        loadRecords();
    })
    .catch(error => {
        console.error("Failed to delete record:", error);
    });
}

function editRecord(id) {
    const title = document.getElementById("editTitle").value;
    const category = document.getElementById("editCategory").value;
    const content = document.getElementById("editContent").value;

    fetch(`/records/${id}`, {
        method: "PUT",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            title: title,
            category: category,
            content: content
        })
    })
    .then(response => {
        if (!response.ok) {
            throw new Error("Failed to update record.");
        }

        return response.json();
    })
    .then(data => {
        console.log(data);
        loadRecords();
    })
    .catch(error => {
        console.error("Failed to update record:", error);
    });
}

document.getElementById("confirmDelete").addEventListener("click", () => {
    if (recordToDelete !== null) {
        deleteRecord(recordToDelete);
        recordToDelete = null;
    }

    document.getElementById("deleteDialog").close();
});

document.getElementById("cancelDelete").addEventListener("click", () => {
    recordToDelete = null;
    document.getElementById("deleteDialog").close();
});

document.getElementById("confirmEdit").addEventListener("click", () => {
    if (recordToEdit !== null) {
        editRecord(recordToEdit);
        recordToEdit = null;
    }

    document.getElementById("editDialog").close();
});

document.getElementById("cancelEdit").addEventListener("click", () => {
    recordToEdit = null;
    document.getElementById("editDialog").close();
});

document.getElementById("recordForm").addEventListener("submit", function(event) {
    event.preventDefault();

    const title = document.getElementById("recordTitle").value;
    const category = document.getElementById("recordCategory").value;
    const content = document.getElementById("recordContent").value;

    fetch("/records", {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            title: title,
            category: category,
            content: content
        })
    })
    .then(response => response.json())
    .then(data => {
        console.log(data);
        loadRecords();
        document.getElementById("recordForm").reset();
    })
    .catch(error => {
        console.error("Failed to create record:", error);
    });
});

const isSignedIn = await checkAuthentication();

if (isSignedIn) {
  document.getElementById("signIn").innerHTML = `<p>Signed in as ${getSignedInName()} (${getSignedInEmail()})</p>`
} else {
  document.getElementById("signIn").innerHTML = `<button onclick="window.location.href='/auth/google'">Sign In</button>`;
}

getDatabaseHealth();
loadRecords();
