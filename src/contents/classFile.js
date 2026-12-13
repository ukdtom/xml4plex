/*********************************************
 * This file contains classes for the frontend contents scripts
 *********************************************/

"use strict";


const prefix = 'ss_elem_';  // Id prefix, that matches the listbox
const additionalParam = 'excludeElements=Producer,Role,Writer,Rating,Director,Image,Guid,UltraBlurColors,Genre,Country,CommonSenseMedia&excludeFields=viewCount,identifier,mediaTagPrefix,librarySectionUUID,grandparentSlug,mediaTagVersion,librarySectionKey,librarySectionTitle,parentRatingKey,grandparentRatingKey,parentGuid,grandparentGuid,grandparentKey,parentKey,titleSort,contentRating,audienceRating,grandparentArt,lastViewedAt,year,duration,originallyAvailableAt,addedAt,updatedAt,audienceRatingImage,hasVoiceActivity,videoProfile,videoFrameRate,container,audioCodec,audioChannels,aspectRatio,height,width,bitrate,id,size,codec,default,bitDepth,chromaLocation,chromaSubsampling,codedHeight,codedWidth,colorPrimaries,colorRange,colorSpace,colorTrc,frameRate,level,profile,refFrames,canNormalizeLoudness,channels,audioChannelLayout,samplingRate,canAutoSync,slug,studio,primaryExtraKey,contentRatingAge,originalTitle&includeExtras=1';
const normalizePath = path => path.replace(/[\\/]+/g, '/'); // Normalize a filename with path
const filePath = file => file.slice(0, file.lastIndexOf('/'));  // Returns a filepath to a file
let options = null; // Store the options so we don't need to fetch them multiple times

async function getOptions() {   // Return the options and store in cache as well
    if (options) {
        return options;
    } else {
        options = await browser.runtime.sendMessage({ event: 'getOptions', prefs: null });
        return options;
    }
}
let fileName = null;

class fileItem {
    constructor() {
        this.type = null;
        this.title = null;
        this.srvID = null;
        this.key = null;
        this.fileName = null;
        this.displayTitle = null;
        this.id = null;
        this.languageTag = null;
        this.showTitle = null;  // Only set if sub is for an episode
        this.se = null; // SxxEyy and only for an episode
        this.resolution = null; // Only for a video
        this.summary = null;
        this.albumTitle = null;
        this.artist = null;
        this.trackNo = null;
        this.videoCodec = null;
        this.parentTitle = null;
        this.grandParentTitle = null;
    }

    async add(response, libPath, type, srvAddress, srvID) {    // public function
        let result = [];
        switch (type) {
            case 'movie':
            case 'episode':
                result = await this.#getLeafItems( {response: response, type: type, libPath: libPath, srvID: srvID } );
                break;
            case 'show':
                result = await this.#getShow( {response: response, libPath: libPath, srvAddress: srvAddress, srvID: srvID } );
                break;
            case 'season':
                result = await this.#getSeason( {response: response, libPath: libPath, srvAddress: srvAddress, srvID: srvID } );
                break;
            case 'album':
                //console.log("Ged 1 addItem", await this.#getItems(response, type, libPath, srvAddress, srvID));
                result = await this.#getItems(response, type, libPath, srvAddress, srvID);
                //result = await this.#addAlbum(response, libPath, srvAddress);
                break;
            default:
        }
        result = this.#makeArrayUnique(result);
        console.log("Ged 3-3 end result", JSON.parse(JSON.stringify(result)))
        return result;
    }

//#region internal functions


    async #addAlbum(response, libPath, srvAddress) {   // Add an album
        const options = await browser.runtime.sendMessage({ event: 'getOptions', prefs: null });
        const lyrics = options? options.lyrics : false;
        let result = [];
        let trackUrls = []; // Placeholder for real track urls
        let images = [];
        let imagesArtist = [];
        let imagePathArtist = null;
        let artistDone = false;
        let imagePath = null;
        let jsonArtist = {};
        const srvID = getIDFromURL(document.URL);
        for (let idxMetadata=0; idxMetadata < response.MediaContainer.Metadata.length; idxMetadata++) {
            const key = response.MediaContainer.Metadata[idxMetadata].key;
            const url = `${srvAddress}${key}?${additionalParam}`;
            const tracks = await fetchUrl(url, srvID);
            if (!artistDone) {  // Need to get artist posters
                let poster = {};
                poster.alt = tracks.MediaContainer.grandparentTitle;
                poster.type = 'coverPoster';
                poster.url = tracks.MediaContainer.grandparentThumb;
                imagesArtist.push(JSON.parse(JSON.stringify(poster)));  // Add cover thumb
                poster.type = 'background';
                poster.url = tracks.MediaContainer.art;
                imagesArtist.push(JSON.parse(JSON.stringify(poster)));  // Add background thumb
            }
            if (response.MediaContainer.Metadata[idxMetadata].hasOwnProperty('Image')) {
                images = images.concat(response.MediaContainer.Metadata[idxMetadata].Image);
            }
            for (let idxTrack=0; idxTrack < tracks.MediaContainer.Metadata.length; idxTrack++) {    // Walk the tracks
                const track = tracks.MediaContainer.Metadata[idxTrack];
                let item = new fileItem();
                item.title = track.title;
                item.type = track.type;
                item.summary = track.summary;
                item.srvID = srvID;
                item.albumTitle = track.parentTitle;
                item.artist = track.grandparentTitle;
                item.displayTitle = `${item.artist} - ${item.albumTitle} - ${item.title} (${item.type})`;
                item.trackNo = track.index;
                for (let idxMedia=0; idxMedia < track.Media.length; idxMedia++) {
                    const media = track.Media[idxMedia];
                    for (let idxPart=0; idxPart < media.Part.length; idxPart++) {
                        const part = media.Part[idxPart];
                        item.key = part.key;
                        const arrKey = item.key.split('/');
                        item.id = `${prefix}-${arrKey[3]}-${arrKey[4]}`;
                        // File
                        item.fileName = this.#getFileName(part.file, libPath);
                        result.push(item);
                        if (!imagePath) { // Set path to images
                            imagePath = this.#getPath(item.fileName);
                            if (!artistDone) {  // Add path for artist posters
                                imagePathArtist = imagePath.slice(0, imagePath.lastIndexOf('/'));
                                artistDone = true;
                            }
                        }
                    }
                }
                if (lyrics) {   // Lyrics selected, so we sadly needs to get the real track as well
                    trackUrls.push( `${srvAddress}${track.key}?${additionalParam}`);
                }
            }
        }
        if (trackUrls.length > 0) {
            for (let idx=0; idx < trackUrls.length; idx++) { // Get the real track info
                const track = await fetchUrl(trackUrls[idx], srvID);
                for (let idxMetadata=0; idxMetadata < track.MediaContainer.Metadata.length; idxMetadata++) {
                    const metadata = track.MediaContainer.Metadata[idxMetadata];
                    for (let idxMedia=0; idxMedia < metadata.Media.length; idxMedia++) {
                        const media = metadata.Media[idxMedia];
                        for (let idxPart=0; idxPart < media.Part.length; idxPart++) {
                            const part = media.Part[idxPart];
                            for (let idxStream=0; idxStream < part.Stream.length; idxStream++) {
                                const stream = part.Stream[idxStream];
                                if (stream.streamType === 4 && stream.provider === 'com.plexapp.agents.localmedia') {  // We found local Lyrics
                                    const item = new fileItem();
                                    item.srvID = srvID;
                                    item.albumTitle = metadata.parentTitle;
                                    item.title = metadata.title;
                                    item.artist = metadata.grandparentTitle;
                                    item.key = stream.key;
                                    item.type = 'lyrics';
                                    item.displayTitle = `${item.artist} - ${item.albumTitle} - ${item.title} - ${stream.extendedDisplayTitle} (${item.type})`;
                                    const arrKey = item.key.split('/');
                                    item.id = `${prefix}-${srvID}-${arrKey[3]}`
                                    // fileName
                                    const fileName = this.#getFileName(part.file, libPath);
                                    const lastDot = fileName.lastIndexOf('.');
                                    item.fileName = normalizePath(`${fileName.slice(0, lastDot)}.${stream.format}`);
                                    result.push(item);
                                }
                            }
                        }
                    }
                }

            }

        }
        result.push.apply(result, this.#addPosters(images, imagePath, srvID));    // Add posters if we have any
        result.push.apply(result, this.#addPosters(imagesArtist, imagePathArtist, srvID, true));    // Add artist posters if we have any

        return result;
    }

    async #addExtraItem(extra, libPath, title) { // Add the extra item
        // ********** TODO Only if extras are present ********
        const item = new fileItem();
        item.title = extra.title;
        item.type = 'extra';
        item.key = extra.Media[0].Part[0].key;
        item.displayTitle = `${title} - ${item.title} (Extra)`;
        item.srvID = await getIDFromURL(document.URL);
        item.resolution = extra.Media[0].videoResolution;
        const arrKey = item.key.split('/');
        item.id = `${prefix}${arrKey[3]}-${arrKey[4]}`;
        //fileName
        item.fileName = this.#getFileName(extra.Media[0].Part[0].file, libPath);
        return item;
    }

//#endregion

//#region active helpers

    async #getSeason( { response, libPath, srvAddress, srvID } ) {   // Get the season
        let result = [];
        for (let idxMetadata=0; idxMetadata < response.MediaContainer.Metadata.length; idxMetadata++) { // Get the children for the season, which are the episodes
            const metadata = response.MediaContainer.Metadata[idxMetadata];
            const url = `${srvAddress}${metadata.key}?checkFiles=1&${additionalParam.replace('Producer,Role,Writer', 'Media,Producer,Role,Writer')}`;
            const children = await fetchUrl(url, srvID);
            for (let idxChildren=0; idxChildren < children.MediaContainer.Metadata.length; idxChildren++) {
                const childMetadata = children.MediaContainer.Metadata[idxChildren];
                const urlEpisode = `${srvAddress}${childMetadata.key}?checkFiles=1&${additionalParam}`;
                const episode = await fetchUrl(urlEpisode, srvID);
                result = result.concat( await this.#getLeafItems({ response: episode, type: 'episode', libPath: libPath, srvID: srvID }) );
            }
        }
        // We got the episodes, posters and extras for those, so we need a path to the season folder
        let pathSeason = [];
        for (let idx=0; idx < result.length; idx++) {   // Walk results and find a filename
            const item = result[idx];
            if (item.hasOwnProperty('fileName')) {
                pathSeason.push(this.#getPath(item.fileName));
                break;
            }
        }
        for (let idxMetadata=0; idxMetadata < response.MediaContainer.Metadata.length; idxMetadata++) { // Get season related extras and posters
            const metadata = response.MediaContainer.Metadata[idxMetadata];
            if (metadata.hasOwnProperty('Extras')) { // We found some extras
                result = result.concat(await this.#addExtras2( {extras: metadata.Extras.Metadata, libPath: pathSeason, itemSrc: metadata, srvID: srvID} ));
            }
            // Now for season posters
            if (metadata.hasOwnProperty('Image')) { // We found some posters
                const images = metadata.Image;
                const itemSrcSeason = new fileItem();
                itemSrcSeason.parentTitle = metadata.parentTitle;
                itemSrcSeason.title = metadata.title;
                itemSrcSeason.type = metadata.type;
                itemSrcSeason.srvID = srvID;
                itemSrcSeason.fileName = `${metadata.title}/tmp.jpg`;  // We need a filename for the show, so we just use the title
                result = result.concat(await this.#addPosters5({posters: images, libPath: pathSeason, itemSrc: itemSrcSeason, srvID: srvID}));
            }
        }
        return result;
    }

    async #getShow( { response, libPath, srvAddress, srvID } ) {   // Get the show
        let result = [];
        for (let idxMetadata=0; idxMetadata < response.MediaContainer.Metadata.length; idxMetadata++) { // Get show related extras and posters
            const metadata = response.MediaContainer.Metadata[idxMetadata];
            if (metadata.hasOwnProperty('Extras')) { // We found some extras
                result = result.concat(await this.#addExtras2( {extras: metadata.Extras.Metadata, libPath: libPath, itemSrc: metadata, srvID: srvID} ));
            }
            const itemSrcShow = new fileItem();
            // Now for show posters
            if (metadata.hasOwnProperty('Image')) { // We found some posters
                const images = metadata.Image;
                itemSrcShow.title = metadata.title;
                itemSrcShow.type = metadata.type;
                itemSrcShow.srvID = srvID;
                itemSrcShow.fileName = `${metadata.title}/tmp.jpg`;  // We need a filename for the show, so we just use the title
               result = result.concat(await this.#addPosters5({posters: images, libPath: await this.#getValue(metadata.Location), itemSrc: itemSrcShow, srvID: srvID}));
            }
            // Let's get the theme as well
            result = result.concat( await this.#getThemeSong( {themeUrl: await this.#getValue(metadata.theme), path: await this.#getValue(metadata.Location), itemSrc: itemSrcShow} ));

        }
        // Let's get the seasons
        for (let idx=0; idx < response.MediaContainer.Metadata.length; idx++) {
            const metadata = response.MediaContainer.Metadata[idx];
            const urlShowChildren = `${srvAddress}${metadata.key}?checkFiles=1&${additionalParam.replace('Producer,Role,Writer', 'Media,Producer,Role,Writer')}`;
            const seasons = await fetchUrl(urlShowChildren, srvID);
            for (let idxSeason=0; idxSeason < seasons.MediaContainer.Metadata.length; idxSeason++) {
                const seasonShow = seasons.MediaContainer.Metadata[idxSeason];
                const urlSeason = `${srvAddress}/library/metadata/${seasonShow.ratingKey}?${additionalParam}`;
                const seasonShow2 = await fetchUrl(urlSeason, srvID);
                result = result.concat(await this.#getSeason( { response: seasonShow2, libPath: libPath, srvAddress: srvAddress, srvID: srvID}));
            }
        }
        return result;
    }

    /* ******** getLeafItems *********
    * return the leaf items (movie, episode and track)
    * Params are provided as named params in a JSON, and are:
    * response: JSON response from PMS when asking directly for the movie, episode or track
    * type: Either movie, episode or track
    * libPath: An array of defined file paths for the PMS library
    * srvID: the PMS MachineIdentifier
    *
    * Return value: An array of fileItem objects
    */
    async #getLeafItems( {response, type, libPath, srvID}) {
        console.log("Ged 4 getLeafItems response", response)
        console.log("Ged 4-3 getLeafItems type, libPath, srvID", type, libPath, srvID)
        let result = [];
        for (let idxMetadata=0; idxMetadata < response.MediaContainer.Metadata.length; idxMetadata++) { // Walk the metadata
            const metadata = response.MediaContainer.Metadata[idxMetadata];
            //console.log("Ged 4-5 metadata", metadata)
            const item = new fileItem();
            item.type = this.#getValue(metadata.type);
            item.summary = this.#getValue(metadata.summary);
            item.title = this.#getValue(metadata.title);
            item.grandParentTitle = this.#getValue(metadata.grandparentTitle);
            item.parentTitle = this.#getValue(metadata.parentTitle);
            item.srvID = srvID;
            const index = this.#getValue(metadata.index);
            if (index) {    // We have an episode
                item.se = `S${(metadata.parentIndex).toString().padStart(2, "0")}E${(metadata.index).toString().padStart(2, "0")}`;
            }
            for (let idxMedia=0; idxMedia < metadata.Media.length; idxMedia++) {    // Walk the media
                const media = metadata.Media[idxMedia];
                console.log("Ged 4-7 media", media)
                item.resolution = this.#getValue(media.videoResolution);
                for (let idxPart=0; idxPart< media.Part.length; idxPart++) {    // Walk the part
                    const part = media.Part[idxPart];
                    console.log("Ged 4-9 part", part)
                    if (!this.#getValue(part.accessible)) { // Media can not be reached
                        break;
                    }
                    item.key = this.#getValue(part.key);
                    item.fileName = this.#getFileName(this.#getValue(part.file), libPath);
                    for (let idxStream=0; idxStream < part.Stream.length; idxStream++) {
                        const stream = part.Stream[idxStream];
                        //console.log("Ged 4-11 stream, item", stream, item, this.#getValue(part.file), this.#getFileName(this.#getValue(part.file), libPath))
                        switch (stream.streamType) {
                            case 1: // Media
                                if (item.se) {  // We have an episode
                                    item.displayTitle = `${item.grandParentTitle} - ${item.se} - ${stream.extendedDisplayTitle} (${item.type})`;
                                } else {    // We have a movie
                                    item.displayTitle = `${item.title} ${stream.extendedDisplayTitle} (${item.type})`;
                                }
                                item.id = `${prefix}${await this.#hashString(item.fileName)}`;
                                console.log("Ged 4-13 item", item)
                                result.push(item);
                                if (metadata.hasOwnProperty('Extras')) { // We found some extras
                                    result = result.concat(await this.#addExtras2( {extras: metadata.Extras.Metadata, libPath: libPath, itemSrc: item, srvID: srvID} ));
                                }
                                if (metadata.hasOwnProperty('Image')) { // We found some posters
                                    result = result.concat(await this.#addPosters5({posters: metadata.Image, libPath: libPath, itemSrc: item, srvID: srvID}));
                                }
                                break;
                            case 3: // Subtitle
                                if (stream.hasOwnProperty('key')) { // We found an external subtitle, so we need to add it as well
                                    const srtItem = JSON.parse(JSON.stringify(item));   // Clone the media
                                    srtItem.displayTitle = `${item.displayTitle} ${stream.extendedDisplayTitle}`;
                                    srtItem.key = stream.key;
                                    srtItem.type = 'subtitle';
                                    srtItem.languageTag = this.#getValue(stream.languageTag);
                                    srtItem.fileName = normalizePath(`${srtItem.fileName.replace(/\.[^/.]+$/, "")}.${stream.languageTag}.${stream.format}`);
                                    srtItem.id = `${prefix}${await this.#hashString(srtItem.fileName)}`;
                                    result.push(srtItem);
                                    break;
                                }
                        }
                    }
                }
            }
        }
        console.log("Ged 4-77 result", result)
        return result;
    }

    async #addPosters5({posters, libPath, itemSrc, srvID}) {
        console.log("Ged 61-1 posters, libPath, itemSrc, srvID", posters, libPath, itemSrc, srvID)
        let result = [];
        const options = await getOptions();
        if (!options || !options.poster) {   // We don't want posters, so we return an empty array
            return result;
        }
        for (let idx=0; idx < posters.length; idx++) {
            const poster = posters[idx];
            const item = new fileItem();
            item.srvID = itemSrc.srvID;
            item.key = poster.url;
            item.type = 'poster';
            if (poster.type === 'coverPoster') {
                poster.type = 'poster';
            }
            const posterType = poster.type.toString().toLowerCase();
            console.log("Ged 71-2 poster", poster)
            switch (itemSrc.type) {
                case 'episode':
                    switch (posterType) {
                        case 'snapshot':
                            item.fileName = `${await this.#getFileNameWithoutExt(itemSrc.fileName)}.jpg`;
                            item.displayTitle = `${itemSrc.grandParentTitle} - ${itemSrc.se} - Poster (${posterType}) (${itemSrc.type})`;
                            break;
                    }
                    break;
                case 'show':
                    item.fileName =item.fileName = `${await this.#getRootFolder(itemSrc.fileName)}/${posterType}.jpg`;
                    item.displayTitle = `${itemSrc.title} - Poster (${posterType}) (${itemSrc.type})`;
                    break;
                case 'season':
                    item.fileName = `${libPath[0]}/${posterType}.jpg`;
                    item.displayTitle = `${itemSrc.parentTitle} - Poster ${itemSrc.title}  (${posterType}) (${itemSrc.type})`;
                    break;
                case 'movie':
                    item.fileName = `${await this.#getRootFolder(itemSrc.fileName)}/${posterType}.jpg`;
                    item.displayTitle = `${itemSrc.title} - Poster (${posterType})`;
            }
            if (item.fileName) {    // Only add if we have a filename
                item.id = `${prefix}${await this.#hashString(item.fileName)}`;
                result.push(item);
            }
            console.log("Ged 100 Poster", itemSrc.type, item)
        }
        return result;
    }

    async #addExtras2({extras, libPath, itemSrc, srvID}) {
        //console.log("Ged 66-3 extras, libPath, itemSrc, srvID", extras, libPath, itemSrc, srvID)
        const result = [];
        if (!extras || extras.length === 0) {
            return result;
        }
        //console.log("Ged 18-3 options", await getOptions())
        const options = await getOptions();

        //console.log("Ged 18-3 options",options)
        if (!options || !options.extras) {   // We don't want extras, so we return an empty array
            return result;
        }
        // We have extras, so we need to add them as well
        //console.log("Ged 18-4 adding extras")
        for (let idxExtra=0; idxExtra < extras.length; idxExtra++) {
            const extra = extras[idxExtra];
            //console.log("Ged 18-4-3 extra", extra)
            if (this.#getValue(extra.guid).startsWith('file')) { // We only want local extras
                const item = new fileItem();
                item.title = this.#getValue(extra.title);
                item.type = 'extra';
                item.srvID = srvID;
                for (let idxMedia=0; idxMedia < extra.Media.length; idxMedia++) {
                    const media = extra.Media[idxMedia];
                    for (let idxPart=0; idxPart < media.Part.length; idxPart++) {
                        const part = media.Part[idxPart];
                        item.key = this.#getValue(part.key);
                        item.fileName = decodeURI(this.#getFileName(this.#getValue(part.file), libPath));
                        item.id = `${prefix}${await this.#hashString(item.fileName)}`;
                        item.displayTitle = `${itemSrc.title} - Extra ${item.title} (${itemSrc.type})`;
                        switch (itemSrc.type) {
                            case 'episode':
                                item.displayTitle = `${itemSrc.grandParentTitle} - ${itemSrc.se} - Extra - ${item.title} (${extra.subtype}) (${itemSrc.type})`;
                                break;
                            case 'show':
                                item.displayTitle = `${itemSrc.title} - Extra - ${item.title} (${extra.subtype}) (${itemSrc.type})`;
                        }
                        result.push(item);
                    }
                }
            }
        }
        console.log("Ged 18-5 result extra", result)
        return result;
    }

    #getValue(key) {    // Returns the value of a key, or null if we fail
        try {
            return key;
        } catch {
            return null;
        }
    }

    async #hashString(inputString) {    // Hash a string
        const encoder = new TextEncoder();
        const data = encoder.encode(inputString);

        const hashBuffer = await crypto.subtle.digest(
            "SHA-256",
            data
        );

        const hashArray = Array.from(
            new Uint8Array(hashBuffer)
        );

        return hashArray
            .map(byte =>
                byte.toString(16).padStart(2, "0")
            )
            .join("");
    }

    #getFileName(fileName, libPath) {    // Returns the fileName normalized
        let result = null;
        for (let idx = 0; idx < libPath.length; idx++) {
            if (fileName.startsWith(libPath[idx]) && ((fileName[libPath[idx].length] == '/') || (fileName[libPath[idx].length] == '\\'))) {
                result = normalizePath(fileName.slice(libPath[idx].length + 1));
                break;
            }
        }
        return result;
    }

    #makeArrayUnique(arrResult) {   // Remove duplicates from result, and sort it
        const ids = [];
        const results = [];
        for (let idx= 0; idx < arrResult.length; idx++){
            const result = arrResult[idx];
            if (!ids.includes(result['id'])) {  // Only add item to queue if not already there
                results.push(JSON.parse(JSON.stringify(result)));
                ids.push(result['id']);
            }
        }
        results.sort((a, b) => a.displayTitle.localeCompare(b.displayTitle));  // Sort result by title
        return results;
    }

//#endregion

//#region internal helpers

    // Returns a media key from the current url
    async #getKeyFromUrl(){
        let key = document.URL.slice(document.URL.indexOf("metadata%2F") + 11);
        if (key.indexOf("&") > -1){
            return key.slice(0, key.indexOf("&"));
        } else {
            return key;
        }
    }


    async #getItems(response, type, libPath, srvAddress = null, srvID) {
        let result = [];
        let extras =[];
        let images = [];
        let path = null;    // Where to save extras and posters
        let title = null;   // Store title so we can use that for extras
        let lastPath = null;
        let themes = [];
        console.log("Ged getItems srvID, type, response, libPath, srvAddress", srvID, type, response, libPath, srvAddress)
        for (let idxMetadata = 0; idxMetadata < response.MediaContainer.Metadata.length; idxMetadata++) {   // Walk the metadata
            const metadata = response.MediaContainer.Metadata[idxMetadata];
            const item = new fileItem();
            console.log("Ged metadata", metadata)
            if (metadata.hasOwnProperty('Location')) {
                for (let idxLoc=0; idxLoc < metadata.Location.length; idxLoc++) {
                    const location = metadata.Location[idxLoc];
                    if (!path) { // Set path for images and extras
                        path = this.#getFileName(location.path, libPath);
                    }
                }
            }
            if (metadata.hasOwnProperty('Extras')) { // We found some extras
                if (metadata.Extras.hasOwnProperty('Metadata')) {
                    extras = extras.concat(metadata.Extras.Metadata);
                }
            }
            if (metadata.hasOwnProperty('Image')) { // We found some posters
                images = images.concat(metadata.Image);
            }
            item.title = metadata.title;
            title = item.title;
            item.type = metadata.type;
            item.summary = metadata.summary;
            item.srvID = srvID;
            switch (item.type) {
                case 'track':
                    item.albumTitle = metadata.parentTitle;
                    item.artist = metadata.grandparentTitle;
                    item.trackNo = metadata.index;
                    item.key = metadata.key;
                    item.displayTitle = `${item.artist} - ${item.albumTitle} - ${item.title} (${item.type})`;
                    const img = {};
                    img['alt'] = 'album';
                    img['type'] = 'coverPoster';
                    img['url'] = metadata.thumb;
                    images.push(img);
                    console.log("Ged 11 img, metadata", img, metadata)
                    result.push(item);
                    break;
                case 'episode':
                    item.se = `S${(metadata.parentIndex).toString().padStart(2, "0")}E${(metadata.index).toString().padStart(2, "0")}`;
                    item.showTitle = metadata.grandparentTitle;
                    // We need the season poster
                    const seasonPoster = {};
                    seasonPoster['alt'] = 'season';
                    seasonPoster['type'] = 'seasonPoster';
                    seasonPoster['url'] = metadata.parentThumb;
                    images.push(seasonPoster);
                    const theme = {};
                    theme['type'] = 'theme';
                    theme['alt'] = `${item.showTitle} (theme)`;
                    theme['url'] = metadata.grandparentTheme;
                    themes.push(theme);
                case 'movie':
                    for (let idxMedia = 0; idxMedia < metadata.Media.length; idxMedia++) {  // Walk the medias
                        const media = metadata.Media[idxMedia];
                        console.log("Ged media", media)
                        if (media.hasOwnProperty('videoResolution')) {
                            item.resolution = media.videoResolution;
                            item.videoCodec = media.videoCodec;
                        }
                        if (media.hasOwnProperty('Part')){
                            for (let idxParts = 0; idxParts < media.Part.length; idxParts++) {  // Walk the parts
                                const part = media.Part[idxParts];
                                if (!part.accessible) { // Item can not be reached
                                    continue;
                                }
                                // filename
                                item.fileName = this.#getFileName(part.file, libPath);
                                fileName = item.fileName;
                                item.id = `${prefix}${await this.#hashString(item.fileName)}`;
                                if (!path) { // Set path for images and extras
                                    path = this.#getPath(item.fileName);
                                }
                                if (!lastPath) {
                                    lastPath = path;
                                }
                                if (part.hasOwnProperty('Stream')) {    // We got streams
                                    let title = null;
                                    for (let idxStream=0; idxStream < part.Stream.length; idxStream++) {
                                        const stream = part.Stream[idxStream];
                                        switch (stream.streamType) {
                                            case 1: // Media
                                                item.key = part.key;
                                                //item.id = `${prefix}${await this.#hashString(item.fileName)}`;
                                                const newItem = JSON.parse(JSON.stringify(item));
                                                if (newItem.se) {   // We have an episode
                                                    title = `${newItem.showTitle} ${stream.extendedDisplayTitle} -${newItem.se}-`;
                                                } else {    // We have a movie
                                                    title = `${item.title} ${stream.extendedDisplayTitle}`;
                                                }
                                                newItem.displayTitle = `${title} (${item.type})`;
                                                if (newItem.key) { // We found a key for the item, so it's okay to add
                                                    result.push(newItem);
                                                }
                                                break;
                                            case 3: // Subtitle
                                                if (stream.hasOwnProperty('key')) { // We found an external subtitle
                                                    const newItem = JSON.parse(JSON.stringify(item));
                                                    newItem.type = 'subtitle';
                                                    newItem.displayTitle = `${title} ${stream.displayTitle} (subtitle)`
                                                    newItem.key = stream.key;
                                                    newItem.languageTag = stream.languageTag;
                                                    // File
                                                    newItem.fileName = normalizePath(`${newItem.fileName.replace(/\.[^/.]+$/, "")}.${stream.languageTag}.${stream.format}`);
                                                    newItem.id = `${prefix}${await this.#hashString(newItem.fileName)}`;
                                                    result.push(newItem);
                                                    break;
                                                }
                                                break;
                                            case 4: // Lyrics
                                                if (stream.provider === 'com.plexapp.agents.lyricfind') {   // We found an external lyric
                                                    const newLyric = JSON.parse(JSON.stringify(item));
                                                    newLyric.type = 'lyric';
                                                    newLyric.key = stream.key;
                                                    newLyric.fileName = `${await this.#getFileNameWithoutExt(newLyric.fileName)}.${stream.format}`;
                                                    newLyric.displayTitle = `${newLyric.artist} - ${newLyric.albumTitle} - ${newLyric.title} - ${stream.extendedDisplayTitle} (${newLyric.type})`;
                                                    newLyric.id = `${prefix}${await this.#hashString(newLyric.fileName)}`;
                                                    result.push(newLyric);
                                                }
                                            break;
                                        }
                                    }
                                }
                            }
                        }
                    }
                    break;
                case 'season':
                    for (let idxMetadata=0; idxMetadata < response.MediaContainer.Metadata.length; idxMetadata++) {
                        const seasonMetadata = response.MediaContainer.Metadata[idxMetadata];
                        const url = `${srvAddress}${seasonMetadata.key}?${additionalParam.replace('Producer,Role,Writer', 'Media,Producer,Role,Writer')}`;
                        const children = await fetchUrl(url, srvID);
                        for (let idxChildren=0; idxChildren < children.MediaContainer.Metadata.length; idxChildren++) {
                            const child = children.MediaContainer.Metadata[idxChildren];
                            const childUrl = `${srvAddress}${child.key}?checkFiles=1&${additionalParam}`;
                            const episode = await fetchUrl(childUrl, srvID);
                            const seasonEpisode = await this.#getItems(episode, 'episode', libPath, srvAddress, srvID);
                            result = result.concat(seasonEpisode);
                        }
                    }
                    break;
                case 'show':
                    for (let idxMetadata=0; idxMetadata < response.MediaContainer.Metadata.length; idxMetadata++) {
                        const show = response.MediaContainer.Metadata[idxMetadata];
                        const url = `${srvAddress}${show.key}?checkFiles=1&${additionalParam.replace('Producer,Role,Writer', 'Media,Producer,Role,Writer')}`;
                        const showSeasons = await fetchUrl(url, srvID);
                        for (let idxSeason=0; idxSeason < showSeasons.MediaContainer.Metadata.length; idxSeason++) {
                            const showSeason = showSeasons.MediaContainer.Metadata[idxSeason];
                            // Now grap the episodes for the season
                            const urlEpisodes = `${srvAddress}${showSeason.key}?checkFiles=1&${additionalParam.replace('Producer,Role,Writer', 'Media,Producer,Role,Writer')}`;
                            const episodes = await fetchUrl(urlEpisodes, srvID);
                            // Now get metadata for each episode
                            for (let idxEpisode=0; idxEpisode < episodes.MediaContainer.Metadata.length; idxEpisode++) {
                                const urlEpisode = `${srvAddress}${episodes.MediaContainer.Metadata[idxEpisode].key}?checkFiles=1&${additionalParam}`;
                                const episode = await fetchUrl(urlEpisode, srvID);
                                result = result.concat(await this.#getItems(episode, 'episode', libPath, srvAddress, srvID));
                            }
                        }
                    }
                    break;
                case 'album':
                    for (let idxMetadata=0; idxMetadata < response.MediaContainer.Metadata.length; idxMetadata++) {
                        const metadata = response.MediaContainer.Metadata[idxMetadata];
                        const childUrl = `${srvAddress}${metadata.key}?${additionalParam}`;
                        console.log("Ged 13-3 tracksUrl", childUrl)
                        const tracks = await fetchUrl(childUrl, srvID);
                        console.log("Ged 13-5 tracks", tracks)
                        for (let idxTrack=0; idxTrack < tracks.MediaContainer.Metadata.length; idxTrack++) {
                            const trackAlbum = tracks.MediaContainer.Metadata[idxTrack];
                            const trackURL = `${srvAddress}${trackAlbum.key}?checkFiles=1&${additionalParam}`;
                            const trackResp = await fetchUrl(trackURL, srvID);
                            console.log("Ged 13-7 track", trackResp)
                            const track = await this.#getItems(trackResp, 'track', libPath, srvAddress, srvID);
                            console.log("Ged 97 path, length, tracks", path, track.length, track)
                            result = result.concat(track);
                            if (!path) {
                                if (track.length > 0) {
                                    console.log("Ged 97-3 fileName", track[0].fileName)
                                    path = this.#getRootFolder(track[0].fileName);
                                }
                            }
                        }
                    }
                    break;
                default:
                    console.log("Ged 22 type, response", item.type, response)
            }
            if (extras.length > 0) {
                result = result.concat(await this.#addExtras(extras, libPath, title, srvID));
            }
            console.log("Ged 88 images, path, srvID, type, item", images, path, srvID, type, item)
            console.log("Ged 88-2 lastPath", lastPath)
            /*
            const imgTypes = ['movie', 'episode', 'album', 'track'];
            if (images.length > 0 && imgTypes.includes(type)) {
                if (type === 'episode') {
                    type = metadata.parentTitle;
                }
                */
                result = result.concat(await this.#addPosters2(images, path, item, srvID));

                //result = result.concat(await this.#addPosters4(images, path, item));
            //}
            if (themes.length > 0) {
                result = result.concat(await this.#addTheme(themes, path, item));
            }
        }
        return result;
    }

    async #getThemeSong( { themeUrl, path, itemSrc } ) { // Get the theme song for a show
        console.log("Ged 4 getThemeSong themeUrl, path, itemSrc", themeUrl, path, itemSrc)
        let result = [];
        const item = new fileItem();
        item.srvID = itemSrc.srvID;
        item.key = themeUrl;
        item.type = 'theme';
        item.title = `${itemSrc.title} - (theme)`;
        item.displayTitle = item.title;
        item.fileName = `${await this.#getRootFolder(itemSrc.fileName)}/theme.mp3`;
        item.id = `${prefix}${await this.#hashString(item.fileName)}`;
        result.push(item);
        return result;
    }

    async #addTheme(themes, path, itemSrc) {    // Add a theme song
        let result = [];
        const themeSongs = this.#makeArrayUnique(themes);
        for (let idx=0; idx < themeSongs.length; idx++) {
            const item = new fileItem();
            const theme = themeSongs[idx];
            item.srvID = itemSrc.srvID;
            item.key = theme.url;
            item.type = 'theme';
            item.title = `${itemSrc.showTitle} (theme song)`;
            item.displayTitle = item.title;
            item.fileName = `${await this.#getRootFolder(itemSrc.fileName)}/theme.mp3`;
            item.id = `${prefix}${await this.#hashString(item.fileName)}`;
            result.push(item);
        }
        return result;
    }



    #addPosters(images, imagePath, srvID, artist = false){ // Add posters
        let result = [];
        for (let idx=0; idx < images.length; idx++) {
            //const image = artist? images[idx] : images[0][idx];
            const image = images[idx];
            let item = new fileItem();
            item.srvID = srvID;
            item.key = image.url;
            const arrKeys = item.key.split('/');
            item.type = 'poster'
            // Filename
            item.fileName = normalizePath(`${imagePath}/${item.title}.jpg`);
            if (image.type === 'coverPoster') {
                item.title = 'cover';
            } else {
                item.title = image.type;
            }
            if (artist){
                item.id = `${prefix}${arrKeys[3]}-${arrKeys[5]}-${item.title}-artist`;
                //item.displayTitle = `${image.alt} - ${item.title} (${item.type}) (artist)`;
                item.displayTitle = `${item.title} (${item.type}) (artist)`;
            } else {
                item.id = `${prefix}${arrKeys[3]}-${arrKeys[5]}-${item.title}`;
                //item.displayTitle = `${image.alt} - ${item.title} (${item.type})`;
                item.displayTitle = `Ged-${item.title}-Ged2- (${item.type})`;
            }
            result.push(item);
        }
        return result;
    }

    /* Add posters
    * images is in a formal like: {alt: '2 Guns', type: 'coverPoster', url: '/library/metadata/118942/thumb/1789783839'} and we do not use the alt value
    * path is where the posters should be placed
    * type is what type of media the poster is for, like artist, album, movie, show, season, episode
    * srvID is the server ID where the posters are located
    */
    async #addPosters2(images, path, itemSrc, srvId) {
        console.log("Ged 22 got a poster call images, path, itemSrc, srvId, length", images, path, itemSrc, srvId, images.length)
        let result = [];    // Result array to return
        if (images.length === 0) {    // No posters found
            return result;
        }
        for (let idx = 0; idx < images.length; idx++) { // Walk the images
            const image = images[idx];
            console.log("Ged 22-2 image", image)
            const item = new fileItem();
            item.srvID = itemSrc.srvID;
            item.key = image.url;
            item.type = 'poster';
            item.url = image.url;
            // Since we have a type in both images as well as the type param, we'll use switches inside switches
            switch (itemSrc.type) {
                case 'movie':
                    console.log("Ged 22-3 got a movie poster")
                    switch (image.type) {
                        case 'coverPoster':
                            item.fileName = `${path}/cover.jpg`;
                            item.displayTitle = `${itemSrc.title} - Poster Cover`;
                            break;
                        case 'background':
                            item.fileName = `${path}/background.jpg`;
                            item.displayTitle = `${itemSrc.title} - Poster Background`;
                            break;
                        case 'clearLogo':
                            item.fileName = `${path}/clearLogo.jpg`;
                            item.displayTitle = `${itemSrc.title} - Poster clearLogo`;
                            break;
                        case 'backgroundSquare':
                            item.fileName = `${path}/backgroundSquare.jpg`;
                            item.displayTitle = `${itemSrc.title} - Poster backgroundSquare`;
                            break;
                    }
                break;
            }
            item.id = `${prefix}${await this.#hashString(item.fileName)}`;
            result.push(item);
        }
        console.log("Ged 22-19 result", result)
        return result;
    }

    #getPath(fileName) {   // Get the image path from a filename
        const normFile = normalizePath(fileName);
        let dir = normFile.slice(0, normFile.lastIndexOf('/'))
        if (dir.endsWith('/')) {
            dir = dir.slice(0, dir.lastIndexOf('/'));
        }
        return dir;
    }

    #getFileNameWithoutExt(fileName) {
        const lastDot = fileName.lastIndexOf('.');
        return fileName.slice(0, lastDot);
    }

    async #addExtras(extras, libPath, title, srvID) {
        let result = [];
        for (let idxExtra=0; idxExtra < extras.length; idxExtra++) {
            const extra = extras[idxExtra];
            if (extra.guid.startsWith('file:')) {   // We got a local extra
                const item = new fileItem();
                item.type = 'Extra';
                item.title = extra.title;
                if (extra.hasOwnProperty('Media')) {
                    for (let idxMedia=0; idxMedia < extra.Media.length; idxMedia++) {
                        const media = extra.Media[idxMedia];
                        item.resolution = media.videoResolution;
                        if (media.hasOwnProperty('Part')) {
                            for (let idxPart=0; idxPart < media.Part.length; idxPart++) {
                                const part = media.Part[idxPart];
                                item.key = part.key;
                                item.fileName = this.#getFileName(part.file, libPath);
                                item.displayTitle = `${title} - ${item.title} (Extra)`;
                                const arrKey = part.key.split('/');
                                item.id = `${prefix}${srvID}-${arrKey[3]}`;
                                item.srvID = srvID;
                                result.push(item);
                            }
                        }
                    }
                }
            }
        }
        return result;
    }

    #getRootFolder(fileName) {
        const idx = fileName.indexOf('/');
        return fileName.slice(0, idx);
    }
}

//#endregion
