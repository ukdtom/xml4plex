/*****************************************
 * This is used by the option page
 * If changing, remember we might need to 
 * increment the versionOptions const in
 * the contentScript.js
 *****************************************/

'use strict';

import { langCodes } from './../shared/langCodes.js'
import { MultiSelect } from  '../shared/Multiselect/MultiSelect.js'

/*
*Array of elements to listen for changes, and what to toggle enabled/disabled for checkboxes
* If value is null, it's just to set the checkbox checked state
*/
const listenID_Disable = [
    {'extras': 'divExtras'},
    {'extrasSel': null},
    {'media': 'resolutions'},
    {'subSel': 'divSubs'},
    {'tracks': 'divTracks'},
    {'tracksSel': null},
    {'lyrics': 'divLyrics'},
    {'lyricsSel': null},
    {'poster': 'divPosters'},
    {'posterSel': null},
    {'snapshotSel': null},
    {'themeSong' : 'divThemeSong'},
    {'themeSongSel': null}
];

// Get the save button and add a click event listener
const btnSave = document.getElementById('btnSave');
btnSave.addEventListener("click", saveOptions);

// Create the multiselect for subtitle languages
const subsSelected = new MultiSelect('#subsSelected', {
    placeholder: 'Click to select',
    search: true,
    selectAll: true,
    data: []
});

window.addEventListener('DOMContentLoaded', function () {   // Load the options when the DOM is loaded
  loadOptions();
});

enableDisableAndListen();

/* Create event listners, that looks for changes on elements,
* and the disable/enable other divs
* Use the const named listenID_Disable*/
async function enableDisableAndListen() {
    for (let idxEventListner=0; idxEventListner < listenID_Disable.length; idxEventListner++) { // Add event listner functions
        const event = listenID_Disable[idxEventListner];
        const elListen = document.getElementById((Object.keys(event)[0]));
        if (event[Object.keys(event)[0]]) {
            elListen.addEventListener("change", function() {  // Enable or disable the div value element
                const elDivDisable = document.getElementById(event[Object.keys(event)[0]]);
                if (elListen.checked) {
                    elDivDisable.removeAttribute('disabled')
                }  else {
                    elDivDisable.setAttribute('disabled','');
                }
            });
        }
    }
}

/* Enable or disable divs based on their parent settings */
function enableDisable() {
    for (let idx=0; idx < listenID_Disable.length; idx++) { // walk the listenID_Disable array
        const entry = listenID_Disable[idx];
        const parrentEl = document.getElementById((Object.keys(entry)[0]));
        if (entry[Object.keys(entry)[0]]) { // Not NULL
            const toggleDivID = document.getElementById(entry[Object.keys(entry)[0]]);
            if (parrentEl.checked) {
                toggleDivID.removeAttribute('disabled')
            }  else {
                toggleDivID.setAttribute('disabled','');
            }
        }
    }
}

// Set the default value of the checkboxes
function setCheckBoxValues( { options: options} ) {
    for (let idx=0; idx < listenID_Disable.length; idx++) { // walk the listenID_Disable array
        const entry = listenID_Disable[idx];
        const el = document.getElementById((Object.keys(entry)[0]));
        el.checked = options[Object.keys(entry)[0]];
    }
}

async function saveCheckBoxes() {
    const options = await browser.runtime.sendMessage({ event: 'getOptions', prefs: null });   // Get options
    for (let idx=0; idx < listenID_Disable.length; idx++) { // walk the listenID_Disable array
        const entry = listenID_Disable[idx];
        const el = document.getElementById((Object.keys(entry)[0]));
        options[Object.keys(entry)[0]] = el.checked;
    }
    return options;
}

async function saveOptions() {
    const selected = subsSelected.options.data.filter(obj => {
        return obj.selected === true;
    })
    const options = await saveCheckBoxes();
    const arrSelected = selected.map(obj => obj.value);
    options.selectSubs = arrSelected;
    const elRes = document.getElementById("resolution");
    options.selectRes = elRes.value;
    const elResMax = document.getElementById("resolutionMax");
    options.selectResMax = elResMax.value;
    const elResMin = document.getElementById("resolutionMin");
    options.selectResMin = elResMin.value;
    await browser.storage.local.set({'options': options});
    alert("Options saved!\nPlease reload the page to apply the changes.");
}

async function loadOptions() {  // Load the options from storage and populate the page
    let options = await browser.runtime.sendMessage({ event: 'getOptions', prefs: null });
    setCheckBoxValues( { options: options } );
    // Subs
    const arrSelectedSubs = options.selectSubs || [];  // Get the selected subs from storage
    const data = [];
    for (const idx in langCodes) {
        let option = langCodes[idx];
        if (arrSelectedSubs.includes(option.value)) {
            option.selected = true;
        }
        data.push(option);
    }
    subsSelected.data = data;
    subsSelected.refresh();
    // Res
    const elRes = document.getElementById("resolution");
    elRes.value = options.selectRes;
    const elResMax = document.getElementById("resolutionMax");
    elResMax.value = options.selectResMax;
    const elResMin = document.getElementById("resolutionMin");
    elResMin.value = options.selectResMin;
    enableDisable();
}