document.addEventListener("DOMContentLoaded", () => {
    const pingButton = document.getElementById("pingButton");
    const result = document.getElementById("pingResult");

    if (!pingButton || !result) {
        return;
    }

    pingButton.addEventListener("click", async () => {
        pingButton.disabled = true;
        pingButton.textContent = "Calling backend…";
        result.className = "ping-result";
        result.textContent = "Sending GET /api/ping";

        try {
            const response = await fetch("/api/ping", {
                method: "GET",
                headers: { "Accept": "application/json" },
                credentials: "same-origin"
            });

            if (!response.ok) {
                throw new Error(`Request failed with HTTP ${response.status}`);
            }

            const data = await response.json();
            result.className = "ping-result success";
            result.textContent = `Backend replied: ${data.message} · status: ${data.status}`;
        } catch (error) {
            result.className = "ping-result error";
            result.textContent = error.message || "Could not reach the backend.";
        } finally {
            pingButton.disabled = false;
            pingButton.innerHTML = 'Test backend connection <span aria-hidden="true">→</span>';
        }
    });
});
