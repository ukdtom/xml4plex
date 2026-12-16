/*********************************************
 * This file contains classes for the frontend contents scripts
 *********************************************/

"use strict";


const prefix = 'ss_elem_';  // Id prefix, that matches the listbox
const additionalParam = 'excludeElements=Producer,Role,Writer,Rating,Director,Image,Guid,UltraBlurColors,Genre,Country,CommonSenseMedia&excludeFields=viewCount,identifier,mediaTagPrefix,librarySectionUUID,grandparentSlug,mediaTagVersion,librarySectionKey,librarySectionTitle,parentRatingKey,grandparentRatingKey,parentGuid,grandparentGuid,grandparentKey,titleSort,contentRating,audienceRating,grandparentArt,lastViewedAt,year,duration,originallyAvailableAt,addedAt,updatedAt,audienceRatingImage,hasVoiceActivity,videoProfile,videoFrameRate,container,audioCodec,audioChannels,aspectRatio,height,width,bitrate,id,size,codec,default,bitDepth,chromaLocation,chromaSubsampling,codedHeight,codedWidth,colorPrimaries,colorRange,colorSpace,colorTrc,frameRate,level,profile,refFrames,canNormalizeLoudness,channels,audioChannelLayout,samplingRate,canAutoSync,slug,studio,primaryExtraKey,contentRatingAge,originalTitle&includeExtras=1';
const normalizePath = path => path.replace(/[\\/]+/g, '/'); // Normalize a filename with path
const filePath = file => file.slice(0, file.lastIndexOf('/'));  // Returns a filepath to a file
let options = null; // Store the options so we don't need to fetch them multiple times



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
        this.se = null; // SxxEyy and only for an episode
        this.resolution = null; // Only for a video
        this.summary = null;
        this.albumTitle = null;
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
                result = await this.#getAlbum( {response: response, type: type, libPath: libPath, srvAddress: srvAddress, srvID: srvID } );
                break;
            case 'artist':
                result = await this.#getArtist( {response: response, type: type, libPath: libPath, srvAddress: srvAddress, srvID: srvID } );
                break;
        }
        result = this.#makeArrayUnique(result);
        return result;
    }

//#region internal functions

    async #getOptions() {   // Return the options and store in cache as well
    if (options) {
        return options;
    } else {
        options = await browser.runtime.sendMessage({ event: 'getOptions', prefs: null });
        return options;
    }
    }

    async #getArtist( { response, libPath, srvAddress, srvID } ) {  // Get an artist
        let result = [];
        for (let idx=0; idx < response.MediaContainer.Metadata.length; idx++) {
            const metadata = response.MediaContainer.Metadata[idx];
            let path =  normalizePath( await this.#getValue(metadata.Location[0].path) );
            path = path.slice(path.lastIndexOf('/')+1);
            // Now for artist posters
            if (metadata.hasOwnProperty('Image') && (path)) { // We found some posters
                const images = metadata.Image;
                const artist = new fileItem();
                artist.title = metadata.title;
                artist.type = metadata.type;
                artist.srvID = srvID;
                artist.fileName = `${metadata.title}/tmp.jpg`;  // We need a filename for the show, so we just use the title
                result = result.concat(await this.#addPosters5({posters: images, libPath: path, itemSrc: artist, srvID: srvID}));
            }
            // So time to find albums for this artist
            const url = `${srvAddress}${this.#getValue(metadata.key)}?${additionalParam}`;
            const children = await fetchUrl(url, srvID);
            for (let idxChild=0; idxChild < children.MediaContainer.Metadata.length; idxChild++) {
                const child = children.MediaContainer.Metadata[idxChild];
                const urlAlbum = `${srvAddress}/library/metadata/${child.ratingKey}?${additionalParam}`;
                const album = await fetchUrl(urlAlbum, srvID);
                result = result.concat( await this.#getAlbum( { response: album, libPath: libPath, srvAddress: srvAddress, srvID: srvID}));
            }
        }
        return result;
    }

    async #getAlbum( { response, libPath, srvAddress, srvID } ) {   // Get an album
        let result = [];
        const urlArtistImg = [];
        const options = await this.#getOptions();
        for (let idx=0; idx < response.MediaContainer.Metadata.length; idx++) {
            const metadata = response.MediaContainer.Metadata[idx];
            // We need to get the posters from the artist to make sure they are not floding downwards to the album
            const urlArtist = `${srvAddress}${metadata.parentKey}?${additionalParam}`;
            const artist = await fetchUrl(urlArtist, srvID);
            for (let idxArtist=0; idxArtist < artist.MediaContainer.Metadata.length; idxArtist++) {
                const metadataArtist = artist.MediaContainer.Metadata[idxArtist];
                const artistImages = await this.#getValue(metadataArtist.Image);
                for (let idxartistImages=0; idxartistImages < artistImages.length; idxartistImages++) {
                    if (!urlArtistImg.includes(artistImages[idxartistImages].url)) {
                        urlArtistImg.push(artistImages[idxartistImages].url);
                    }
                }
            }
            // Sadly we also need at least one path from an album track
            const urlChild = `${srvAddress}${await this.#getValue(metadata.key)}?${additionalParam}`;
            const children = await fetchUrl(urlChild, srvID);
            const album = new fileItem();
            for (let idxChildren=0; idxChildren < children.MediaContainer.Metadata.length; idxChildren++) {
                const childMetadata = children.MediaContainer.Metadata[idxChildren];
                const urlTrack = `${srvAddress}${await this.#getValue(childMetadata.key)}?checkFiles=1&${additionalParam}`;
                const track = await fetchUrl(urlTrack, srvID);
                if (!album.fileName) {
                    for (let idxPathMedia=0; idxPathMedia < childMetadata.Media.length; idxPathMedia++) {
                        for (let idxPathPart=0; idxPathPart < childMetadata.Media[idxPathMedia].Part.length; idxPathPart++) {
                            //album.fileName = childMetadata.Media[idxPathMedia].Part[idxPathPart].file;
                            album.fileName = this.#getFileName(childMetadata.Media[idxPathMedia].Part[idxPathPart].file, libPath);
                            break;
                        }
                    }
                }
                if (!options.tracks) {
                    break;
                }
                result = result.concat(await this.#getLeafItems( { response: track, type: 'track', libPath: libPath, srvID: srvID}));
            }
            // Now for album posters
            if (metadata.hasOwnProperty('Image')) { // We found some posters
                const images = metadata.Image;
                //const album = new fileItem();
                album.title = metadata.title;
                album.type = metadata.type;
                album.parentTitle = metadata.parentTitle;
                album.srvID = srvID;
                //album.fileName = `${metadata.title}/tmp.jpg`;  // We need a filename for the show, so we just use the title
                result = result.concat(await this.#addPosters5({posters: images, libPath: libPath, itemSrc: album, srvID: srvID, ignore: urlArtistImg}));
            }
        }
        return result;
    }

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
        let result = [];
        for (let idxMetadata=0; idxMetadata < response.MediaContainer.Metadata.length; idxMetadata++) { // Walk the metadata
            const metadata = response.MediaContainer.Metadata[idxMetadata];
            const item = new fileItem();
            item.type = this.#getValue(metadata.type);
            item.summary = this.#getValue(metadata.summary);
            item.title = this.#getValue(metadata.title);
            item.grandParentTitle = this.#getValue(metadata.grandparentTitle);
            item.parentTitle = this.#getValue(metadata.parentTitle);
            item.srvID = srvID;
            const index = this.#getValue(metadata.index);
            if (type === 'episode') {    // We have an episode
                item.se = `S${(metadata.parentIndex).toString().padStart(2, "0")}E${(metadata.index).toString().padStart(2, "0")}`;
            }
            for (let idxMedia=0; idxMedia < metadata.Media.length; idxMedia++) {    // Walk the media
                const media = metadata.Media[idxMedia];
                item.resolution = this.#getValue(media.videoResolution);
                for (let idxPart=0; idxPart< media.Part.length; idxPart++) {    // Walk the part
                    const part = media.Part[idxPart];
                    if (!this.#getValue(part.accessible)) { // Media can not be reached
                        break;
                    }
                    item.key = this.#getValue(part.key);
                    item.fileName = this.#getFileName(this.#getValue(part.file), libPath);
                    item.id = `${prefix}${await this.#hashString(item.fileName)}`;
                    const options = await this.#getOptions();
                    if (item.type === 'track') {  // Only if a track
                        item.grandParentTitle = metadata.grandparentTitle;
                        item.albumTitle = metadata.parentTitle;
                        item.parentTitle = metadata.parentTitle;
                        item.trackNo = metadata.index;
                        item.displayTitle = ` ${item.grandParentTitle} - ${item.albumTitle} - ${item.title} (${item.type})`;
                        if (metadata.hasOwnProperty('Extras')) { // We found some extras
                            result = result.concat(await this.#addExtras2( {extras: metadata.Extras.Metadata, libPath: libPath, itemSrc: item, srvID: srvID} ));
                        }
                        if (metadata.hasOwnProperty('Image')) { // We found some posters
                            result = result.concat(await this.#addPosters5({posters: metadata.Image, libPath: libPath, itemSrc: item, srvID: srvID}));
                        }
                        if (options.tracks) {   // Only push if we want the tracks
                            result.push(item);
                        }
                    }
                    for (let idxStream=0; idxStream < part.Stream.length; idxStream++) {
                        const stream = part.Stream[idxStream];
                        switch (stream.streamType) {
                            case 1: // Media
                                if (item.se) {  // We have an episode
                                    item.displayTitle = `${item.grandParentTitle} - ${item.se} - ${stream.extendedDisplayTitle} (${item.type})`;
                                    item.grandParentTitle = metadata.grandparentTitle;
                                } else {    // We have a movie
                                    item.displayTitle = `${item.title} ${stream.extendedDisplayTitle} (${item.type})`;
                                }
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
                                }
                                break;
                            case 4: // Lyric
                                if (stream.provider === 'com.plexapp.agents.localmedia' && options.lyrics) {  // We found a local Lyric
                                    const lyric = JSON.parse(JSON.stringify(item));
                                    lyric.displayTitle = ` ${item.grandParentTitle} - ${item.albumTitle} - ${item.title} (lyric) ${stream.extendedDisplayTitle}`;
                                    lyric.key = stream.key;
                                    lyric.type = 'lyric';
                                    lyric.fileName = normalizePath(`${lyric.fileName.replace(/\.[^/.]+$/, "")}.${stream.format}`);
                                    lyric.id = `${prefix}${await this.#hashString(lyric.fileName)}`;
                                    result.push(lyric);
                                }
                        }
                    }
                }
            }
        }
        return result;
    }

    async #addPosters5({posters, libPath, itemSrc, srvID, ignore=null}) {
        let result = [];
        const options = await this.#getOptions();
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
                    break;
                case 'track':   // This is actually not supported, so simply continue
                    break;
                case 'artist':
                    item.fileName = `${libPath}/${posterType}.jpg`;
                    item.displayTitle = `${itemSrc.title} - Poster (${itemSrc.type}) (${posterType})`;
                    break;
                case 'album':
                    if (!ignore.includes(item.key)) {
                        item.fileName = `${this.#getPath(itemSrc.fileName)}/${posterType}.jpg`;
                        item.displayTitle = `${itemSrc.parentTitle} - ${itemSrc.title} - Poster (${itemSrc.type}) (${posterType})`;
                    }
                    break;
            }
            if (item.fileName) {    // Only add if we have a filename
                item.id = `${prefix}${await this.#hashString(item.fileName)}`;
                result.push(item);
            }
        }
        return result;
    }

    async #addExtras2({extras, libPath, itemSrc, srvID}) {
        const result = [];
        if (!extras || extras.length === 0) {
            return result;
        }
        const options = await this.#getOptions();
        if (!options || !options.extras) {   // We don't want extras, so we return an empty array
            return result;
        }
        // We have extras, so we need to add them as well
        for (let idxExtra=0; idxExtra < extras.length; idxExtra++) {
            const extra = extras[idxExtra];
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

    // Returns a media key from the current url
    async #getKeyFromUrl(){
        let key = document.URL.slice(document.URL.indexOf("metadata%2F") + 11);
        if (key.indexOf("&") > -1){
            return key.slice(0, key.indexOf("&"));
        } else {
            return key;
        }
    }

    async #getThemeSong( { themeUrl, path, itemSrc } ) { // Get the theme song for a show
        const options = await this.#getOptions();
        let result = [];
        if (!options.themeSong) {
            return result;
        }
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

    #getRootFolder(fileName) {
        const idx = fileName.indexOf('/');
        return fileName.slice(0, idx);
    }
//#endregion
}
