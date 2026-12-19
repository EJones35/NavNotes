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

async function initialise() {
    const user = await getAuthDetails();

    if (user) {
        document.getElementById("signIn").innerHTML = `
            
            <p><span><img id="profile-picture" src="${user.picture}" alt="${user.name}'s Google profile picture"></span> Signed in as ${user.name} (${user.email})</p>
            <button onclick="logout()">Sign Out</button>`;

		if (user.email.toLowerCase() === "ethan@garyjones.co.uk") {
		    document.getElementById("mainContent").innerHTML = `
		        <section id="adminSection">
		            <h2>Admin</h2>
		            <button id="viewUsers">View Users</button>
		            <div id="userList"></div>
		        </section>
		    `;

		document.getElementById("viewUsers").addEventListener("click", async () => {
			console.log("View Users clicked");
		    const response = await fetch("/admin/users");
		
		    if (!response.ok) {
		        alert("Failed to retrieve users.");
		        return;
		    }
		
		    const users = await response.json();
		    const userList = document.getElementById("userList");
		
		    userList.innerHTML = "";
		
		    users.forEach(user => {
		        const userElement = document.createElement("div");
		
		        const name = document.createElement("h3");
		        name.textContent = user.name || "Unnamed user";
		
		        const email = document.createElement("p");
		        email.textContent = user.email;
		
		        const joined = document.createElement("p");
		        joined.textContent = `Joined: ${user.created_at}`;
		
		        userElement.append(name, email, joined);
		        userList.appendChild(userElement);
		    });
		});
	}
		
        document.getElementById("mainContent").innerHTML += `<form id="recordForm">
    			    <input type="text" id="recordTitle" placeholder="Title (Required)" required>
    			    <input type="text" id="recordCategory" placeholder="Category">
    			    <textarea id="recordContent" placeholder="Content"></textarea>
    			    <button type="submit">Create record</button>
    			</form>

			    <section id="records">
    			    <h2>Records</h2>
    			    <div id="recordList"></div>
    			</section>`;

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
        
        loadRecords();
    } else {
        document.getElementById("signIn").innerHTML =
            `<button onclick="window.location.href='/auth/google'">Sign In</button>`;

         document.getElementById("mainContent").innerHTML = `<p>Sign in to view records</p>`
    }

    getDatabaseHealth();
}

initialise();
