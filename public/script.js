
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

async function getAuthDetails() {
    const response = await fetch("/auth/me");

    if (!response.ok) {
        return null;
    }

    const data = await response.json();

    if (!data.authenticated) {
        return null;
    }

    return data.user;
}

async function checkAuthentication() {
    const user = await getAuthDetails();

    return user !== null;
}

async function logout() {
    try {
        const response = await fetch("/auth/logout", {
            method: "POST"
        });

        if (!response.ok) {
            throw new Error("Failed to log out.");
        }

        window.location.reload();
    } catch (error) {
        console.error(error);
    }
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
                    const customCategory = document.getElementById("editCustomCategory");
                    
                    if (["Information", "Location", "Person", "Objective", ""].includes(record.category)) {
                        document.getElementById("editCategory").value = record.category;
                        customCategory.value = "";
                        customCategory.hidden = true;
                    } else {
                        document.getElementById("editCategory").value = "Other";
                        customCategory.value = record.category;
                        customCategory.hidden = false;
                    }
                    document.getElementById("editContent").value = record.content;

                    document.getElementById("editDialog").showModal();
                });

                recordElement.innerHTML = `
                    <h3>${record.title}</h3>
                    <p id="category" class="pill">${record.category}</p>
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
    const selectedCategory = document.getElementById("editCategory").value;
    let category;

    if (selectedCategory === "Other") {
        category = document.getElementById("editCustomCategory").value.trim();

        if (!category) {
            category = "Other";
        }
    } else {
        category = selectedCategory;
    }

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

async function initialise() {
    const user = await getAuthDetails();

    if (user) {
        document.getElementById("signIn").innerHTML = `
            <p>
                <span>
                    <img id="profile-picture" src="${user.picture}" alt="${user.name}'s Google profile picture">
                </span>
                Signed in as ${user.name} (${user.email})
            </p>
            <button onclick="logout()">Sign Out</button>`;

        document.getElementById("mainContent").innerHTML = `
            <form id="recordForm">
                <input type="text" id="recordTitle" placeholder="Title (Required)" required>

                <select id="recordCategory">
                    <option value="">Select a category</option>
                    <option value="Information">Information</option>
                    <option value="Location">Location</option>
                    <option value="Person">Person</option>
                    <option value="Objective">Objective</option>
                    <option value="Other">Other</option>
                </select>

                <input type="text" id="customCategory" placeholder="Enter your category" hidden>

                <textarea id="recordContent" placeholder="Content"></textarea>

                <button type="submit">Create record</button>
            </form>

            <section id="records">
                <h2>Records</h2>
                <div id="recordList"></div>
            </section>
        `;

        document.getElementById("recordCategory").addEventListener("change", function() {
            const customCategory = document.getElementById("customCategory");

            customCategory.hidden = this.value !== "Other";
        });

        document.getElementById("editCategory").addEventListener("change", function() {
            const customCategory = document.getElementById("editCustomCategory");
        
            customCategory.hidden = this.value !== "Other";
        });

        document.getElementById("recordForm").addEventListener("submit", function(event) {
            event.preventDefault();

            const title = document.getElementById("recordTitle").value;
            const selectedCategory = document.getElementById("recordCategory").value;
            let category;

            if (selectedCategory === "Other") {
                category = document.getElementById("customCategory").value.trim();

                if (!category) {
                    category = "Other";
                }
            } else {
                category = selectedCategory;
            }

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
                document.getElementById("customCategory").hidden = true;
            })
            .catch(error => {
                console.error("Failed to create record:", error);
            });
        });

        loadRecords();

        // Admin section
        if (user.email.toLowerCase() === "ethan@garyjones.co.uk") {
            document.getElementById("mainContent").insertAdjacentHTML("afterbegin", `
                <section id="adminSection">
                    <h2>Admin</h2>
                    <p id="databaseHealth"></p>
                    <h3>Registered Users</h3>
                    <div id="userList"></div>
                </section>
            `);

            getDatabaseHealth();

            fetch("/admin/users")
                .then(response => {
                    if (!response.ok) {
                        throw new Error("Failed to retrieve users.");
                    }

                    return response.json();
                })
                .then(users => {
                    const userList = document.getElementById("userList");

                    users.forEach(user => {
                        const userElement = document.createElement("div");

                        const name = document.createElement("h4");
                        name.textContent = `${user.name || "Unnamed user"} (${user.email})`;

                        const joined = document.createElement("p");
                        joined.textContent = `Joined: ${user.created_at}`;

                        userElement.append(name, joined);
                        userList.appendChild(userElement);
                    });
                })
                .catch(error => {
                    console.error("Failed to retrieve users:", error);
                });
        }

    } else {
        document.getElementById("signIn").innerHTML =
            `<button onclick="window.location.href='/auth/google'">Sign In</button>`;

        document.getElementById("mainContent").innerHTML =
            `<p>Sign in to view records</p>`;
    }
}

initialise();
