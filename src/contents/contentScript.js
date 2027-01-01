"use strict";

//(async () => {await browser.storage.local.clear()})();  // Clear all storage

const versionOptions = 1;   // ***********************  We must increment this every time we change the options page ************************

main();

// Main entry point
async function main(){
    if (!user.hasOwnProperty("id")){    //Need to get user info from the cookie
        user = await getPlexCookie("https://app.plex.tv", "plex_tv_auth");
    }
    getSharedServers();
    checkForUpdate();   // Check for updates on GitHub
    checkForOptions();
}

//#region Internal functions

//gotMedia event triggered
async function gotMedia(request){
    if (request["url"] === document.URL){   //Make sure we still is on the right page
        let el = null;
        while (true) {  // Wait for the title element to be available
            el = document.querySelector('[data-testid="metadata-title"]');
            if (el) {
                break;
            } else {
                await delay(50) // Wait for a short period before checking again
            }
        }
        // Now we have the title element, inject the XML and download icons
        const divXML4Plex = await getIconsDiv();
        el.after(divXML4Plex);
    }
}

async function getIconsDiv(){   // Function to create and return a div containing the XML and download icons
    let server = SharedServers[getIDFromURL(document.URL)];
    while (!server.hasOwnProperty('plexPass')) {
        server = SharedServers[getIDFromURL(document.URL)];
        if (server.hasOwnProperty('plexPass')) {
            break;
        }
         await delay(500);
    }
    const divXML4Plex = document.createElement("div");
    divXML4Plex.id = `divXML4Plex`;
    divXML4Plex.className = "divXML4Plex";
    divXML4Plex.appendChild(await getXMLImg());
    divXML4Plex.appendChild(await getJSONImg());
    if (server["allowSync"] && server["plexPass"]){    // Only if we are allowed to download
        divXML4Plex.appendChild(await getdownImg());
    }
    return divXML4Plex;
}

async function getdownImg() {   // Function to create and return the down arrow image element
    const img = document.createElement("img");
    img.src = await browser.runtime.getURL("assets/down-arrow.png");
    img.alt = "Down Arrow";
    img.style.width = "20px";
    img.title = "Download";
    img.onclick = function() {  clickDownIcon(); };
    img.className = "hand";
    return img;
}

async function getJSONImg() {   // Function to create and return the JSON image element
    const img = document.createElement("img");
    img.src = browser.runtime.getURL("assets/json.png");
    img.alt = "JSON";
    img.style.width = "20px";
    img.title = "View JSON";
    img.onclick = function() {  clickJSONIcon(); };
    img.className = "hand";
    return img;
}

async function clickJSONIcon(){   // Function to handle the click event on the JSON icon
    const srvID = getIDFromURL(document.URL);
    const key = getKeyFromUrl(document.URL);
    await openJSONTab(srvID, key);
}

async function getXMLImg() {   // Function to create and return the XML image element
    const srvID = getIDFromURL(document.URL);
    const key = getKeyFromUrl(document.URL);
    const urlXML = `${SharedServers[srvID]["address"]}/library/metadata/${key}?${xmlJSONParams}&X-Plex-Token=${SharedServers[srvID]["accessToken"]}`;
    const aXML = document.createElement("a");
    aXML.href = urlXML;
    aXML.target = "_blank";
    const img = document.createElement("img");
    img.src = browser.runtime.getURL("assets/xml.png");
    img.alt = "XML";
    img.style.width = "20px";
    img.title = "View XML";
    aXML.appendChild(img);
    return aXML;
}

function clickDownIcon(){   // Function to handle the click event on the download icon
    const srvID = getIDFromURL(document.URL);
    download(SharedServers[srvID]["address"], getKeyFromUrl(document.URL));
}

// Hide modal
function fileSelectModalClose(){
    const modal = document.getElementById(`${manifest.name}-fileSelectModal`);
    modal.style.display = "none";
    modal.remove();
}

// Create a modal file selector for downloads
async function createFileSelect(files){
    const options = await getOptions();
    // Main div
    let fileSelectModal = document.createElement("div");
    fileSelectModal.id = `${manifest.name}-fileSelectModal`;
    fileSelectModal.classList = "media-info-modal modal modal-lg fade in";
    fileSelectModal.ariaHidden = "false";
    fileSelectModal.style = "display: block; show: true";
    document.body.appendChild(fileSelectModal); // Add the modal to the document
    // Modal Dialog
    let fileSelectModalDialog = document.createElement("div");
    fileSelectModalDialog.className = "modal-dialog";
    fileSelectModal.appendChild(fileSelectModalDialog);
    // Modal Content
    let fileSelectModalContent = document.createElement("div");
    fileSelectModalContent.className = "modal-content";
    fileSelectModalDialog.appendChild(fileSelectModalContent);
    // Modal Header
    let fileSelectModalHeader = document.createElement("div");
    fileSelectModalHeader.className = "modal-header";
    let fileSelectModalbtnClose = document.createElement("button");
    fileSelectModalbtnClose.type = "button";
    fileSelectModalbtnClose.className = "close";
    fileSelectModalbtnClose.onclick = function() {  fileSelectModalClose(); };
    // ************ Missing below pic on the modal??? ****************
    let pic = document.createElement("i");
    pic.classList = "glyphicon remove-2";
    fileSelectModalbtnClose.appendChild(pic);
    fileSelectModalHeader.appendChild(fileSelectModalbtnClose);
    let title = document.createElement("h4");
    title.className = "modal-title";
    let titlePic = document.createElement("i");
    titlePic.classList = "modal-icon glyphicon circle-info";
    title.appendChild(titlePic);
    title.innerText = `Select files to download`;
    fileSelectModalHeader.appendChild(title);
    fileSelectModalContent.appendChild(fileSelectModalHeader);
    // Modal body
    let fileSelectModalBody = document.createElement("div");
    fileSelectModalBody.classList = "modal-body modal-body-scroll dark-scrollbar";
    //fileSelectModalBody.innerHTML = `<p>Select items to dowwnload</p>`;
    let fileSelectModalBodyMedia = document.createElement("div");
    // Add a select all checkbox
    let item = document.createElement('div');
    let itemCB = document.createElement("input");
    itemCB.type = "checkbox";
    itemCB.id = 'all';
    itemCB.style.marginRight = "5px";
    item.appendChild(itemCB);
    let itemCBLbl = document.createElement("label");
    itemCBLbl.setAttribute("for", 'all');
    itemCBLbl.innerText = 'All';
    item.appendChild(itemCBLbl);
    fileSelectModalBodyMedia.appendChild(item);
    for (let idx = 0; idx < files.length; idx++){   // Add items to the modal
        let item = document.createElement('div');
        let itemCB = document.createElement("input");
        itemCB.type = "checkbox";
        itemCB.id = files[idx]['id'];
        itemCB.style.marginRight = "5px";
        itemCB.value = files[idx];
        item.appendChild(itemCB);
        let itemCBLbl = document.createElement("label");
        itemCBLbl.setAttribute("for", files[idx]['id']);
        itemCBLbl.innerText = files[idx]['displayTitle'];
        // Auto Select based on options
        switch (files[idx]['type']) {
            case "subtitle":
                if (options.selectSubs.includes(files[idx]['languageTag'])) {
                    itemCB.checked = true;
                }
                break;
            case "lyric":
                if (options.lyricsSel) {
                    itemCB.checked = true;
                }
                break;
            case "poster":
                if (options.posterSel) {
                    itemCB.checked = true;
                }
                break;
            case "extra":
                if (options.extraSel) {
                    itemCB.checked = true;
                }
                break;
            case 'track':
                if (options.tracksSel) {
                    itemCB.checked = true;
                }
                break;
            case 'episode':
            case 'movie':
                const resolution = files[idx]['videoResolution'];
                if (resolution === options.selectRes || resolution === options.selectResMax || resolution === options.selectResMin) {
                    itemCB.checked = true;
                }
                break;
            case 'theme':
                if (options.themeSongSel) {
                    itemCB.checked = true;
                }
                break;
            default:
                break;
        }
        item.appendChild(itemCBLbl);
        fileSelectModalBodyMedia.appendChild(item);

    }
    fileSelectModalBody.appendChild(fileSelectModalBodyMedia);
    fileSelectModalContent.appendChild(fileSelectModalBody);
    // Modal footer
    let fileSelectModalFooter = document.createElement("div");
    fileSelectModalFooter.className = "modal-footer";
    let fileSelectModalFooterContents = document.createElement("div");
    fileSelectModalFooterContents.className = "pull-left";
    // Download button
    let fileSelectModalFooterContentsBtnDwn = document.createElement("button");
    fileSelectModalFooterContentsBtnDwn.type = "button";
    fileSelectModalFooterContentsBtnDwn.innerText = "Add to download queue";
    fileSelectModalFooterContentsBtnDwn.onclick = function() { downloadItems(files); };
    fileSelectModalFooterContents.appendChild(fileSelectModalFooterContentsBtnDwn);
    fileSelectModalFooter.appendChild(fileSelectModalFooterContents);
    fileSelectModalContent.appendChild(fileSelectModalFooter);
    const all = document.getElementById('all');
    all.addEventListener('change', () => {
        const allInputs = document.getElementsByTagName("input");
        for (var i = 0, max = allInputs.length; i < max; i++){
            if (allInputs[i].type === 'checkbox')
                allInputs[i].checked = all.checked;
        }
    })
}

// Initiate the download selection view, and send an array of selected items to the queue
async function downloadItems(files){
    const srvID = getIDFromURL(document.URL);
    let itemsDwn = [];
    let arrItemsDwn = [];   // Used by the Queue
    for (let i = 0; i < files.length; i++){
        let el = document.getElementById(`${files[i]['id']}`);
        if (el.checked){
            itemsDwn.push(i);
        }
    }
    fileSelectModalClose();
    if (itemsDwn.length > 0){   // User selected items to download
        for (let i = 0; i < itemsDwn.length; i++){
            arrItemsDwn.push(files[itemsDwn[i]]);
        }
        await browser.runtime.sendMessage({ event: 'enqueue', prefs: arrItemsDwn});
    } else {
        alert("Nothing selected for download")
    }
}

async function download(srvAddress, key){
    let files = await fetchMediaInfo(srvAddress, key);
    if (files.length > 0){    // We got some files
        createFileSelect(files);
    }
}

//#endregion