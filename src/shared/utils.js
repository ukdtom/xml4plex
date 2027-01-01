/*********************************************
 * This file contains shared functions and consts
 * used by the frontend contents scripts
 *********************************************/

"use strict";

//#region Event Listners and handlers

// Requests allowed
const validRequests = ['gotMedia'];
const returnVal = [];   //Requests where we want to return something from
// Message listner
browser.runtime.onMessage.addListener((request, sender, sendResponse) => {
    console.log("Ged 98 request", request)
    if (sender.id === browser.runtime.id && validRequests.includes(request.event)){  // Only accept if it came from us and is a valid request
        handleListener(request).then(sendResponse);
        if (returnVal.includes(request.event)){
            return true; // return true to indicate you want to send a response asynchronously
        }
    } else {
        console.error("Ged 3-3 unauthorized request", request.event)
    }
});

// Handle events
async function handleListener(request){
    let result = null;
    const { event, prefs } = request;
    switch (event) {
        case 'gotMedia':
            gotMedia(request);
            break;
        default:
            break;
    }
    return result;
}


//#endregion

//#region Functions and Consts for all frontend

// We sadly use some global variables for all frontend
var user = {};      // Signed-in Plex user
var SharedServers = {}; // Shared servers

// Param list for JSON and XML view
const xmlJSONParams = `checkFiles=1&includeAllConcerts=1&includeBandwidths=1&includeChapters=1&includeChildren=1&includeConcerts=1&includeExtras=1&includeFields=1&includeGeolocation=1&includeLoudnessRamps=1&includeMarkers=1&includeOnDeck=1&includePopularLeaves=1&includePreferences=1&includeRelated=1&includeRelatedCount=1&includeReviews=1&includeStations=1`;

const manifest = browser.runtime.getManifest();  // Get the manifest info

async function getOptions() {   // Return the options from storage
    return await browser.runtime.sendMessage({ event: 'getOptions', prefs: null });
}

async function fetchUrl(url, srvID) {  // Return a json response or null if we have an error
    const header = getHeader( { token: SharedServers[srvID]["accessToken"]});
    let jsonResponse = null;
    try {
        await fetch(url, {headers: header}).then( async response => {
            if (response.ok){
                jsonResponse = await response.json();
            }
        });
    } catch(error) {
        alert(`Download failed: ${error}`);
    }
    return jsonResponse
}

/****************
* Returns the header used to call both plex.tv as well as PMS
* Params:
* token:      The Plex Token
* array:      Default as false, meaning we return an array of header as JSON, else an array, for native
*             plugin downloads
* acceptJSON: Default is true, meaning we accept 'application/JSON', and else we
*             do not specify return format
*
* We assume header is used for GET method only
*****************/
function getHeader( { token, array = false, acceptJSON = true} ) {
    let retVal;
    if (array) {    // We need to return an array of strings (Native chrome)
        const resultArr = [];
        resultArr.push({'X-Plex-Product' : manifest.name});
        resultArr.push({'X-Plex-Version' : manifest.version});
        resultArr.push({'X-Plex-Client-Identifier' : browser.runtime.id});
        resultArr.push({'X-Plex-Token' : token});
        if (acceptJSON) {
            resultArr.push({'Accept' : 'application/json'});
        }
        retVal = resultArr;
    } else {    // We need a JSON header
        // Build result as a JSON
        const resultJSON = {};
        resultJSON['X-Plex-Product'] = manifest.name;
        resultJSON['X-Plex-Version'] = manifest.version;
        resultJSON['X-Plex-Client-Identifier'] = browser.runtime.id;
        if (acceptJSON) {
            resultJSON['Accept'] = 'application/json';
        }
        resultJSON['X-Plex-Token'] = token;
        retVal = resultJSON;
    }
    return retVal;
}

// Returns an array of Library paths defined for libID
async function getSectionPath( { srvInfo, libID } ){
    let result = [];
    // Start by getting the media info
    let url = `${srvInfo.address}/library/sections`;
    const header = getHeader( { token: srvInfo.accessToken })
    let jsonResponse;
    try {
        await fetch(url, {headers: header}).then( async response => {
            if (response.ok){
                jsonResponse = await response.json();
            }
        });
    } catch(error) {
        alert(`Download failed: ${error}`);
    }
    const directories = jsonResponse["MediaContainer"]["Directory"];
    for (let i = 0; i < directories.length; i++){
        if (directories[i]["key"] == libID.toString()){    // Found the correct library
            for (let x = 0; x < directories[i]["Location"].length; x++){    // add paths to result
                result.push(directories[i]["Location"][x]["path"]);
            }
            break;
        }
    }
    return result;
}

// Returns index of n'th orcurrence of a substring in a string
function getPosition(string, subString, index) {
  return string.split(subString, index).join(subString).length;
}

async function checkForUpdate() {   // Check if a newer version is avail on github
    const idx = getPosition(manifest.homepage_url, '/', 3);
    const subStr = manifest.homepage_url.toString().slice(idx);
    const urlAPIGithub = `https://api.github.com/repos${subStr}/releases/latest`;
    let gitVer = null
    await fetch(urlAPIGithub)
        .then(function(response) { return response.json(); })
        .then(function(json) {
            // use the json
            gitVer = json['tag_name'];
        });
    if (gitVer) {
        const gitNum = Number(gitVer.replace(/\D/g,''));    // Stripped everything besides numbers, and converted into a number
        const maniNum = Number(manifest.version.replace(/\D/g,''));
        if (gitNum > maniNum) {
            const alertMsg = `You are running version v${manifest.version} of "${manifest.name}", \nbut version ${gitVer} is ready for download on: \n${manifest.homepage_url}/releases/latest`;
            alert(alertMsg);
        }
    }
}

// A delay function
const delay = millis => new Promise((resolve, reject) => {
  setTimeout(_ => resolve(), millis)
});

// Returns a server machine ID from an url
function getIDFromURL(url){
    return url.substring(getPosition(url, "/", 6)+1,getPosition(url, "/", 7))
}

// Returns a media key from the current url
function getKeyFromUrl(){
    let key = document.URL.slice(document.URL.indexOf("metadata%2F") + 11);
    if (key.indexOf("&") > -1){
        return key.slice(0, key.indexOf("&"));
    } else {
        return key;
    }
}

async function checkForOptions() {    // Alert user if option page has changed
    const options = await getOptions();
    if (versionOptions > options.version) { // Alert user that option page has been updated
        alert('New options detected for xml4Plex\nPlease visit the option page to set those if needed');
        options.version = versionOptions;
        await browser.storage.local.set({'options': options});
    }
}

// Get stored value from local storage
const getStoredKey = async (key) => {
    return new Promise((resolve, reject) => {
      browser.storage.local.get([key], function (result) {
        if (result[key] === undefined) {
            reject(false);
        } else {
            resolve(result[key]);
        }
      });
    });
};

// Open a new tab and show JSON info
async function openJSONTab(srvID, key) {
    const header = getHeader( { token: SharedServers[srvID].accessToken } )
    const urlJSON = `${SharedServers[srvID]["address"]}/library/metadata/${key}?${xmlJSONParams}&X-Plex-Token=${SharedServers[srvID]["accessToken"]}`;
    let resJSON = null
    await fetch(urlJSON, {
        method: 'GET',
        headers: header
        })
        .then(function(response) { return response.json(); })
        .then(function(json) {
            // use the json
            resJSON = JSON.stringify(json, null, 2)
        });
    const prefs = {};
    prefs['url'] = urlJSON;
    prefs['data'] = resJSON;
    browser.runtime.sendMessage({ event: 'showJSON', prefs: JSON.parse(JSON.stringify(prefs))}).catch(() => {});
}

// Fetch with a default timeout with a default of 8000 millisec
async function fetchWithTimeout(uri, options = {}) {
    const { timeout = 8000 } = options;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);

    const response = await fetch(uri, {
        ...options,
        signal: controller.signal
    });
    clearTimeout(timer);
    return response;
}

//Send list of shared servers to the backend
async function setGlobalVars() {
    const prefs = {"servers": Object.keys(SharedServers)};
    return new Promise((resolve, reject) => {
        browser.runtime.sendMessage({ event: 'setGlobalVars', prefs: prefs }, senderResponse => {
            if (senderResponse){
                resolve(senderResponse);
            } else {
                reject();
            }
        });
    });
}

// Get User Info, and return a JSON with the info, or null if failed
async function getPlexCookie(domain, name) {
    const prefs = {"url": domain, "name": name};
    return new Promise((resolve, reject) => {
        browser.runtime.sendMessage({ event: 'getPlexCookie', prefs: prefs }, senderResponse => {
            if (senderResponse){
                resolve(senderResponse);
            } else {
                reject();
            }
        });
    });
}

async function fetchMediaInfo(srvAddress, key) {   // Fetch media for modal selector
    showSpinner();  // Show loading spinner
    // Avoid getting too much info from the PMS
    const addParams = new params();
    const url = `${srvAddress}/library/metadata/${key}?${addParams.getParams()}`;
    const srvID = getIDFromURL(document.URL);
    // Start by getting the media info
    const response = await fetchUrl(url, srvID);
    const type = response.MediaContainer.Metadata[0].type;
    const libPath = await getSectionPath( { srvInfo: SharedServers[srvID], libID: response['MediaContainer']["librarySectionID"] } );
    let items = new fileItem();
    const result = await items.add(response, libPath, type, srvAddress, srvID)
    hideSpinner();  // Hide spinner
    return result;
}

// Start fetching shared servers in the backend
async function getSharedServers(){
    const prefs = { "header": getHeader( { token: user["authentication_token"] } ) };
    let url = "https://plex.tv/api/v2/resources?includeHttps=1&includeRelay=1";
    // Get the shared servers
    let result = {};
    let resources = null;
    try {
        await fetch(url, {headers: prefs["header"]}).then( async response => {
            if (response.ok){
                resources = await response.json();
                // Now only add needed info
                for (var i = 0; i < resources.length; i++){
                    if (resources[i]["product"] === "Plex Media Server"){
                        // Fill out the gaps
                        let value = {};
                        value["name"] = resources[i]["name"];
                        value["accessToken"] = resources[i]["accessToken"];
                        value["connections"] = resources[i]["connections"];
                        value["machine_identifier"] = resources[i]["clientIdentifier"];
                        SharedServers[resources[i]["clientIdentifier"]] = value;
                        getAddressAndInfo(SharedServers[resources[i]["clientIdentifier"]]);
                    }
                }
            } else {
                console.error(`Status ${response.status} happened for url: ${url}`)
                console.error(`Status TXT ${response.statusText} happened for url: ${url}`)
                return null;
            }
        });
    } catch (error) {
        console.error(`Getting url: ${url} failed with error ${JSON.stringify(error)}`);
        result = null;
    }
    setGlobalVars();
}

// Get connection address and more info and update the var SharedServers
async function getAddressAndInfo(srvInfo){
    const header = getHeader( { token: srvInfo["accessToken"] } )
    for (var i=0; i < srvInfo["connections"].length; i++){
        if (!srvInfo["connections"][i]["local"] && !srvInfo["connections"][i]["relay"]){
            try {
                let url = `${srvInfo["connections"][i]["uri"]}/media/providers`;
                const response = await fetchWithTimeout(url, {headers: header, timeout: 6000});
                const data = await response.json();
                srvInfo["plexPass"] = data["MediaContainer"]["myPlexSubscription"];
                srvInfo["allowSync"] = data["MediaContainer"]["allowSync"];
                srvInfo["address"] = srvInfo["connections"][i]["uri"];
                SharedServers[srvInfo["machine_identifier"]] = srvInfo;
                delete SharedServers[srvInfo["machine_identifier"]]["connections"];
                break;
            } catch (error) {
                // Catches timeout errors if the request takes longer than 6 seconds
                console.log(error.name === 'AbortError');
            }
        }
    }
    browser.runtime.sendMessage({ event: 'sharedServers', prefs: SharedServers});
}


//#endregion