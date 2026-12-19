fetch("/health")
	.then(response => response.json())
	.then(data => {
		console.log(data);
		document.getElementById("databaseHealth").innerHTML = `<p id="databaseHealth">Current health: ${data}</p>`
	})
	.catch(error => {
		console.error("API connection failed:", error);
		document.getElementById("databaseHealth").innerHTML = `<p id="databaseHealth">"API connection failed: ${error}"</p>`
	});
