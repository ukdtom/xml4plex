/*****************************************
 * This is used by the option page
 * If changing, remember we might need to 
 * increment the versionOptions const in
 * the contentScript.js
 *****************************************/

'use strict';

import { langCodes } from './../shared/langCodes.js'
import { MultiSelect } from  '../shared/Multiselect/MultiSelect.js'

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

const elLyrics = document.getElementById("lyrics");
elLyrics.addEventListener("change", function() {  // Enable or disable the lyricsSel checkbox based on the lyrics checkbox
    const elLyricsSel = document.getElementById("lyricsSel");
    elLyricsSel.disabled = !elLyrics.checked;
});

const elPoster = document.getElementById("poster");
elPoster.addEventListener("change", function() {  // Enable or disable the posterSel checkbox based on the poster checkbox
    const elPosterSel = document.getElementById("posterSel");
    elPosterSel.disabled = !elPoster.checked;
    const elsnapshotSel = document.getElementById("snapshotSel");
    elsnapshotSel.disabled = !elPoster.checked;
});

const elExtras = document.getElementById("extras");
elExtras.addEventListener("change", function() {  // Enable or disable the extrasSel checkbox based on the extras checkbox
    const elExtrasSel = document.getElementById("extrasSel");
    elExtrasSel.disabled = !elExtras.checked;
});

const elTracks = document.getElementById("tracks");
elTracks.addEventListener("change", function() {  // Enable or disable the extrasSel checkbox based on the extras checkbox
    const elTracksSel = document.getElementById("tracksSel");
    elTracksSel.disabled = !elTracks.checked;
});

const elTheme = document.getElementById("themeSong");
elTheme.addEventListener("change", function() {  // Enable or disable the extrasSel checkbox based on the extras checkbox
    const elThemeSel = document.getElementById("themeSongSel");
    elThemeSel.disabled = !elTheme.checked;
});


const elsubSelect = document.getElementById("subSelect");
elsubSelect.addEventListener("change", function() {  // Enable or disable the extrasSel checkbox based on the extras checkbox
    /*
    const elresolution = document.getElementById("resolution");
    elresolution.disabled = !elsubSelect.checked;
    const resolutionMax = document.getElementById("resolutionMax");
    resolutionMax.disabled = !elsubSelect.checked;
    const resolutionMin = document.getElementById("resolutionMin");
    resolutionMin.disabled = !elsubSelect.checked;
    */
   const elsubSelector = document.getElementById('subSelector');
   if (elsubSelect.checked) {
    elsubSelector.removeAttribute('disabled')
   }  else {
    elsubSelector.setAttribute('disabled','');
   }
});


async function saveOptions() {
    const selected = subsSelected.options.data.filter(obj => {
        return obj.selected === true;
    })
    const arrSelected = selected.map(obj => obj.value);
    const options = await browser.runtime.sendMessage({ event: 'getOptions', prefs: null });   // Get options
    options.selectSubs = arrSelected;
    const elRes = document.getElementById("resolution");
    console.log("Selected resolution: " + elRes.value);
    options.selectRes = elRes.value;
    const elResMax = document.getElementById("resolutionMax");
    options.selectResMax = elResMax.value;
    const elResMin = document.getElementById("resolutionMin");
    options.selectResMin = elResMin.value;
    const elLyrics = document.getElementById("lyrics");
    options.lyrics = elLyrics.checked;
    const elLyricsSel = document.getElementById("lyricsSel");
    options.lyricsSel = elLyricsSel.checked;
    const poster = document.getElementById("poster");
    options.poster = poster.checked;
    const elPosterSel = document.getElementById("posterSel");
    options.posterSel = elPosterSel.checked;
    const elExtras = document.getElementById("extras");
    options.extras = elExtras.checked;
    const elExtrasSel = document.getElementById("extrasSel");
    options.extrasSel = elExtrasSel.checked;
    const eltracks = document.getElementById("tracks");
    options.tracks = eltracks.checked;
    const eltracksSel = document.getElementById("tracksSel");
    options.tracksSel = eltracksSel.checked;
    const elthemeSong = document.getElementById("themeSong");
    options.themeSong = elthemeSong.checked;
    const elthemeSongSel = document.getElementById("themeSongSel");
    options.themeSongSel = elthemeSongSel.checked;
    const elsnapshotSel = document.getElementById("snapshotSel");
    options.snapshotSel = elsnapshotSel.checked;
    const elsubSelect = document.getElementById("subSelect");
    options.subSel = elsubSelect.checked;
    await browser.storage.local.set({'options': options});

    alert("Options saved!\nPlease reload the page to apply the changes.");
}

async function loadOptions() {  // Load the options from storage and populate the page
    let options = await browser.runtime.sendMessage({ event: 'getOptions', prefs: null });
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
    // Subs
    const elsubSelect = document.getElementById("subSelect");
    elsubSelect.checked = options.subSel;
    // Theme
    const elTheme = document.getElementById("themeSong");
    elTheme.checked = options.themeSong;
    const elThemeSel = document.getElementById("themeSongSel");
    elThemeSel.checked = options.themeSongSel;
    // Lyrics
    const elLyrics = document.getElementById("lyrics");
    elLyrics.checked = options.lyrics;
    const elLyricsSel = document.getElementById("lyricsSel");
    elLyricsSel.checked = options.lyricsSel;
    elLyricsSel.disabled = !options.lyrics;  // Disable the lyricsSel checkbox if lyrics is not checked
    // Posters
    const elPoster = document.getElementById("poster");
    elPoster.checked = options.poster;
    const elPosterSel = document.getElementById("posterSel");
    elPosterSel.checked = options.posterSel;
    elPosterSel.disabled = !options.poster;  // Disable the posterSel checkbox if poster is not checked
    const elsnapshotSel = document.getElementById("snapshotSel");
    elsnapshotSel.checked = options.snapshotSel;
    elsnapshotSel.disabled = !options.poster;  // Disable the posterSel checkbox if poster is not checked
    // Extras
    const elExtras = document.getElementById("extras");
    elExtras.checked = options.extras;
    const elExtrasSel = document.getElementById("extrasSel");
    elExtrasSel.checked = options.extrasSel;
    elExtrasSel.disabled = !options.extras;  // Disable the extrasSel checkbox if extras is not checked
    // Tracks
    const elTracks = document.getElementById("tracks");
    elTracks.checked = options.tracks;
    const elTracksSel = document.getElementById("tracksSel");
    elTracksSel.checked = options.tracksSel;
    elTracksSel.disabled = !options.tracks;  // Disable the extrasSel checkbox if extras is not checked

}