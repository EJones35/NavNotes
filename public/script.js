fetch("/health")
	.then(response => response.json())
	.then(data => {
		console.log(data);
		document.getElementById("databaseHealth").textContent = `API: ${data.status} | Database: ${data.database}`;
	})
	.catch(error => {
		console.error("API connection failed:", error);
		document.getElementById("databaseHealth").textContent = `API connection failed: ${error}`;
	});
