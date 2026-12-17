/* Browser helper for the intake functions. No webhook URL lives here. */
(function () {
  async function read(response) {
    var data = {};
    try {
      data = await response.json();
    } catch (error) {
      data = {};
    }
    return { status: response.status, data: data };
  }

  window.RALLY_POST = async function (url, payload) {
    var response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify(payload)
    });
    return read(response);
  };

  window.RALLY_STATUS = async function (url) {
    var response = await fetch(url, { headers: { "Accept": "application/json" } });
    return read(response);
  };
})();
