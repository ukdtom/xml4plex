/*********************************************
 * This file contains classes for the frontend contents scripts
 *********************************************/

"use strict";

const additionalParam = 'excludeElements=Producer,Role,Writer,Rating,Director,Image,Guid,UltraBlurColors,Genre,Country,CommonSenseMedia&excludeFields=viewCount,identifier,mediaTagPrefix,librarySectionUUID,grandparentSlug,mediaTagVersion,librarySectionKey,librarySectionTitle,parentRatingKey,grandparentRatingKey,parentGuid,grandparentGuid,grandparentKey,titleSort,contentRating,audienceRating,grandparentArt,lastViewedAt,year,duration,originallyAvailableAt,addedAt,updatedAt,audienceRatingImage,hasVoiceActivity,videoProfile,videoFrameRate,container,audioCodec,audioChannels,aspectRatio,height,width,bitrate,id,size,codec,default,bitDepth,chromaLocation,chromaSubsampling,codedHeight,codedWidth,colorPrimaries,colorRange,colorSpace,colorTrc,frameRate,level,profile,refFrames,canNormalizeLoudness,channels,audioChannelLayout,samplingRate,canAutoSync,slug,studio,primaryExtraKey,contentRatingAge,originalTitle&includeExtras=1&includeChildren=1';

/* This class returns a parameter list for url
* calls towards PMS, so we only get the bare
* minimum we need
* */
class params {
    constructor() {
        this.params = null;
    }

    getParams() {
        this.params = `${this.#includeParams.join('&')}&excludeElements=${this.#excludeElements.join(',')}&excludeFields=${this.#excludeFields.join(',')}`;
        return this.params;
    }

    #includeParams = [
        'includeChildren=1',
        'includeExtras=1',
        'checkFiles=1'
    ]

    #excludeElements = [
        'CommonSenseMedia',
        'Country',
        'Director',
        'Genre',
        'Guid',
        'Producer',
        'Rating',
        'Role',
        'Similar',
        'UltraBlurColors',
        'Writer'
    ]

    #excludeFields = [
        'addedAt',
        'art',
        'alt',
        'audienceRating',
        'audienceRatingImage',
        'audioChannels',
        'audioChannelLayout',
        'audioProfile',
        'aspectRatio',
        'audioCodec',
        'bitDepth',
        'bitrate',
        'bottomLeft',
        'bottomRight',
        'canAutoSync',
        'canNormalizeLoudness',
        'channels',
        'chapterSource',
        'childCount',
        'chromaLocation',
        'chromaSubsampling',
        'codec',
        'codedHeight',
        'codedWidth',
        'colorPrimaries',
        'colorRange',
        'colorSpace',
        'colorTrc',
        'container',
        'contentRating',
        'contentRatingAge',
        'default',
        'displayTitle',
        'duration',
        'frameRate',
        'gainOffset',
        'grandparentContentRating',
        'grandparentGuid',
        'grandparentKey',
        'grandparentRatingKey',
        'grandparentSlug',
        'grandparentStudio',
        'guid',
        'hasVoiceActivity',
        'height',
        'id',
        'identifier',
        'indexes',
        'language',
        'languageCode',
        'lastViewedAt',
        'leafCount',
        'level',
        'librarySectionKey',
        'librarySectionTitle',
        'librarySectionUUID',
        'loudness',
        'loudnessAnalysisVersion',
        'lra',
        'nocache',
        'originallyAvailableAt',
        'originalTitle',
        'parentGuid',
        'parentRatingKey',
        'parentSlug',
        'parentStudio',
        'parentTheme',
        'parentThumb',
        'parentYear',
        'peak',
        'profile',
        'refFrames',
        'samplingRate',
        'selected',
        'slug',
        'studio',
        'tagline',
        'threshold',
        'thumb',
        'titleSort',
        'topLeft',
        'topRight',
        'updatedAt',
        'width',
        'viewCount',
        'viewGroup',
        'viewMode',
        'viewedLeafCount',
        'videoFrameRate',
        'videoProfile',
        'year'
    ]
}

let fileName = null;

class fileItem {
    constructor() {
        this.accessible = null;
        this.displayTitle = null;
        this.extendedDisplayTitle = null;
        this.file = null;
        this.filePath = null;
        this.format = null;
        this.grandparentTitle = null;
        this.id = null;
        this.index = null;
        this.key = null;
        this.languageTag = null;
        this.parentIndex = null;
        this.parentTitle = null;
        this.se = null;
        this.subType = null;
        this.summary = null;
        this.srvID = null;
        this.title = null;
        this.type = null;
        this.videoCodec = null;
        this.videoResolution = null;
        this.size = null;
    }

    async add(response, libPath, type, srvAddress, srvID) {    // public function
        console.log("Ged 10-3 add response, type, libPath, srvID", response, type, libPath, srvID)
        const options = await getOptions();
        let result = [];
        switch (type) {
            case 'movie':
            case 'episode':
                result = await this.#getLeaf( {response: response, type: type, libPath: libPath, srvID: srvID, options: options } );
                break;
            case 'show':
                //result = await this.#getShow( {response: response, libPath: libPath, srvAddress: srvAddress, srvID: srvID } );
                result = await this.#getShow2( {response: response, libPath: libPath, srvAddress: srvAddress, srvID: srvID, options: options } );
                break;
            case 'season':
                //result = await this.#getSeason( {response: response, libPath: libPath, srvAddress: srvAddress, srvID: srvID } );
                result = await this.#getSeason2( {response: response, libPath: libPath, srvAddress: srvAddress, srvID: srvID, options: options } );
                break;
            case 'album':
                //result = await this.#getAlbum( {response: response, type: type, libPath: libPath, srvAddress: srvAddress, srvID: srvID, options: options } );
                result = await this.#getAlbum2( {response: response, type: type, libPath: libPath, srvAddress: srvAddress, srvID: srvID, options: options } );
                break;
            case 'artist':
                result = await this.#getArtist( {response: response, type: type, libPath: libPath, srvAddress: srvAddress, srvID: srvID, options: options } );
                break;
        }
        result = this.#makeArrayUnique(result);
        console.log("Ged 1 final result", result)
        return result;
    }

//#region internal functions and consts

    #prefix = 'ss_elem_';  // Id prefix, that matches the listbox
    #normalizePath = path => path.replace(/[\\/]+/g, '/'); // Normalize a filename with path
    #filePath = file => file.slice(0, file.lastIndexOf('/'));  // Returns a filepath to a file

    async #getAlbum2( { response, libPath, srvAddress, srvID, options } ) {    // Digest an album
        console.log("Ged 66-3-1 getAlbum2 response", response)
        console.log("Ged 66-3-2 getAlbum2 libPath", libPath)
        console.log("Ged 66-3-3 getAlbum2 srvAddress", srvAddress)
        console.log("Ged 66-3-4 getAlbum2 srvID", srvID)
        console.log("Ged 66-3-5 getAlbum2 options", options)
        const result = [];
        const albumItem = new fileItem();
        

        return result;
    }

    async #getThemeSong( { themeUrl, itemSrc } ) { // Get the theme song for a show
        let result = [];
        const item = new fileItem();
        item.srvID = itemSrc.srvID;
        item.key = themeUrl;
        item.type = 'theme';
        item.title = `${itemSrc.title} Show (Theme Song)`;
        item.displayTitle = item.title;
        item.fileName = `${itemSrc.filePath}/theme.mp3`;
        item.id = `${this.#prefix}${await this.#hashString(item.fileName)}`;
        result.push(item);
        return result;
    }

    async #getSeason2( {response, libPath, srvAddress, srvID, options} ) {
        //console.log("Ged 11-3 getSeason2 response, libPath, srvID", response, libPath, srvAddress, srvID)
        let result = [];
        let seasonItem = new fileItem();
        const addParams = new params();
        for (let idx=0; idx < response.MediaContainer.Metadata.length; idx++) {
            const metadata = response.MediaContainer.Metadata[idx];
            const parentKeys = [];
            parentKeys.push(metadata.parentKey);
            seasonItem = this.#setProperties( {item: seasonItem, obj: metadata} );
            const urlChildren = `${srvAddress}${seasonItem.key}?${addParams.getParams()}`;
            const children = await fetchUrl(urlChildren, srvID);
            seasonItem.filePath = this.#filePath(await this.#getItemPath( {file: children.MediaContainer.Metadata[0].Media[0].Part[0].file, libPath: libPath} ));
            for (let idxChild=0; idxChild < children.MediaContainer.Metadata.length; idxChild++) {
                const seasonChild = children.MediaContainer.Metadata[idxChild];
                const urlChild = `${srvAddress}${seasonChild.key}?${addParams.getParams()}`;
                const child = await fetchUrl( urlChild, srvID);
                result = result.concat( await this.#getLeaf( { response: child, type: 'episode', libPath: libPath, srvID: srvID, options: options} ));
            }
            seasonItem.srvID = srvID;
            result = result.concat( await this.#addPoster( {posters: metadata.Image, itemSrc: seasonItem, parentKeys: parentKeys, options: options } ));
        }
        console.log("Ged 11-22 ********** REMEMBER SEASON EXTRAS! **************")
        return result;
    }

    async #getShow2( {response, libPath, srvAddress, srvID, options} ) {
        //console.log("Ged 11-3 getShow2 response, libPath, srvID", response, libPath, srvAddress, srvID)
        let result = [];
        let metadata;
        let showItem = new fileItem();
        for (let idx=0; idx < response.MediaContainer.Metadata.length; idx++) {
            metadata = response.MediaContainer.Metadata[idx];
            showItem = this.#setProperties( { item: showItem, obj: metadata} );
            showItem.filePath = await this.#getItemPath( {file: metadata.Location[0].path, libPath: libPath} );
            showItem.srvID = srvID;
            // Now the children as in seasons
            if (metadata.hasOwnProperty('Children')) {
                if (metadata.Children.hasOwnProperty('Metadata')) {
                    let addParams = new params();
                    addParams = addParams.getParams();
                    for (let idxChildren=0; idxChildren < metadata.Children.Metadata.length; idxChildren++) {
                        const objChild = metadata.Children.Metadata[idxChildren];
                        const urlChild = `${srvAddress}/library/metadata/${objChild.ratingKey}?${addParams}`;
                        const child = await fetchUrl(urlChild, srvID);
                        result = result.concat( await this.#getSeason2( { response: child, libPath: libPath, srvAddress: srvAddress, srvID: srvID, options: options} ));
                    }
                }
            }
            result = result.concat( await this.#addPoster( {posters: metadata.Image, itemSrc: showItem, level: 'show', options: options} ));
        }
        console.log("Ged 3-22 ********** REMEMBER SHOW EXTRAS! **************")
        if (metadata.hasOwnProperty('theme') && options.themeSong) {    // We need the theme song as well
            result = result.concat( await this.#getThemeSong( { themeUrl: metadata.theme, itemSrc: showItem} ));
        }
        return result;
    }

    async #getItemPath( { file, libPath } ) {
        for (let idx=0; idx < libPath.length; idx++) {
            if (file.startsWith(libPath[idx])) {
                console.log("Ged 55 fileSlice", file.slice(libPath[idx].length+1))
                console.log("Ged 55-2 normalize", this.#normalizePath(file.slice(libPath[idx].length+1)));

                return this.#normalizePath(file.slice(libPath[idx].length+1));
            }
        }
    }

    #getFilePath( { file }) { // Returns the path to a file
        return file.toString().slice(0, file.lastIndexOf( '/' ));
    }

    async #getLeaf( {response, type, libPath, srvID, options}) {
        console.log("Ged 13-3 getLeaf response, type, libPath, srvID", response, type, libPath, srvID)
        let result = [];
        for (let idxMetadata=0; idxMetadata < response.MediaContainer.Metadata.length; idxMetadata++) {
            const metadata = response.MediaContainer.Metadata[idxMetadata];
            let item = new fileItem();
            item = this.#setProperties( {item: item, obj: metadata} );
            if (metadata.hasOwnProperty('Media')) {
                for (let idxMedia=0; idxMedia < metadata.Media.length; idxMedia++) {
                    const media = metadata.Media[idxMedia];
                    item = this.#setProperties( {item: item, obj: media} );
                    if (media.hasOwnProperty('Part')) {
                        for (let idxPart=0; idxPart < media.Part.length; idxPart++) {
                            const part = media.Part[idxPart];
                            item = this.#setProperties( {item: item, obj: part} );
                            item = await this.#itemCorrect( {item: item, srvID: srvID, libPath: libPath });
                            if (item.accessible) {
                                if (options.media) {
                                    result.push(item);  // Just pushed an episode, a track or a movie
                                }
                                if (part.hasOwnProperty('Stream')) {    // Look for subs or lyrics
                                    for (let idxStream=0; idxStream < part.Stream.length; idxStream++) {
                                        const stream = part.Stream[idxStream];
                                        switch (stream.streamType) {
                                            case 3: // Subtitle
                                                if (options.subSel) {
                                                    if (stream.hasOwnProperty('key')) { // And it's an external one
                                                        let srtItem = new fileItem();
                                                        srtItem = JSON.parse(JSON.stringify(item))  // Copy movie or episode object
                                                        srtItem = this.#setProperties( {item: srtItem, obj: stream});
                                                        srtItem.type = 'subtitle';
                                                        srtItem = await this.#itemCorrect( {item: srtItem, srvID: srvID, level: item.type})
                                                        result.push(srtItem);
                                                    }
                                                }
                                                break;
                                        }
                                    }
                                }
                                // Posters
                                if (metadata.hasOwnProperty('Image')) {
                                    result = result.concat( await this.#addPoster( {posters: metadata.Image, itemSrc: item, options: options} ));
                                }
                            }
                        }
                    }
                }
            }
        }
        return result;
    }

    /* Posters parameters:
    * posters: the image array from a leaf object
    * itemSrc: the item of the leaf object
    * Return: an array of poster items, if selected in the options
    */
    async #addPoster( {posters, itemSrc, parentKeys=null, options} ) {
        //console.log("Ged 7-3 addPoster posters, itemSrc,  parentKeys", posters, itemSrc, parentKeys)
        let result = [];
        //const options = await getOptions();
        if (!options.poster) {
            return result;
        }
        for (let idxPoster=0; idxPoster < posters.length; idxPoster++) {
            const poster = posters[idxPoster];
            if (!this.#posterValid( { poster: poster, parentKeys} )) {
                continue;
            }
            if (poster.type === 'coverPoster') {
                poster.type = 'cover';
            }
            //console.log("Ged 7-4 options.snapshotSel, poster.type, itemSrc.type", options.snapshotSel, poster.type, itemSrc.type)
            if (options.snapshotSel && poster.type === 'snapshot' && itemSrc.type === 'episode') {  // Skip is it's a snapshot, and we don't want that
                continue;
            } else {
                if (poster.type != 'snapshot' && itemSrc.type === 'episode') {
                    continue;
                }

            }
            let item = new fileItem;
            item = JSON.parse(JSON.stringify(itemSrc)); // Clone the episode object
            item.type = 'poster';
            item.subType = poster.type.toString().toLowerCase();
            item.srvID = itemSrc.srvID;
            item.key = poster.url;

            switch (itemSrc.type) {
                case 'episode':
                    //if (!options.snapshotSel) {
                        //if (poster.type === 'snapshot') {   // Only type allowed for an episode
                            //item.subType = poster.type;
                            item.file = `${await this.#getFileNameWithoutExt(itemSrc.file)}.jpg`;
                            //item.key = poster.url;
                            item = await this.#itemCorrect( {item: item, level: 'episode'} );
                            //result.push(item);
                            /*
                            item.se = `S${item.parentIndex.toString().padStart(2,'0')}E${item.index.toString().padStart(2,'0')}`;
                item.displayTitle = `${item.grandparentTitle} ${item.se} (${this.#capitalizeFirstLetter(item.type)}) ${videoResolutionPretty} ${item.videoCodec}`;
                */
                        //}
                    //}
                    break;
                case 'movie':
                    item.file = `${await this.#getRootFolder(itemSrc.file)}/${item.subType}.jpg`;
                    item = await this.#itemCorrect( {item: item, level: 'movie'} );
                    //result.push(item);
                    break;
                case 'season':
                    if (!parentKeys.includes(poster.url.slice(0, this.#getnthIndex(poster.url, '/', 4)))) {
                        item.file = `${itemSrc.filePath}/${item.subType}.jpg`;
                        item.displayTitle = `${item.parentTitle} ${this.#capitalizeFirstLetter(itemSrc.type)} ${itemSrc.index.toString().padStart(2,'0')} (${this.#capitalizeFirstLetter(item.type)}) ${this.#capitalizeFirstLetter(item.subType)}`;
                    }
                    break;
                case 'show':
                    item.file = `${itemSrc.filePath}/${item.subType}.jpg`;
                    item.displayTitle = `${itemSrc.title} ${this.#capitalizeFirstLetter(itemSrc.type)} (${this.#capitalizeFirstLetter(item.type)}) ${this.#capitalizeFirstLetter(item.subType)}`;
                    break;
            }
            item.id = `${this.#prefix}${await this.#hashString(item.file)}`;
            result.push(item);
        }
        console.log("Ged 7-7 result", result)
        return result;
    }

    // returns true or false regarding if a poster should be added
    #posterValid( {poster, parentKeys = null}) {
        if (!parentKeys) {  // If we do not have any parentKeys, consider it a valid poster
            return true;
        }
        const posterStart = poster.url.slice(0, this.#getnthIndex(poster.url, '/', 4));
        return (parentKeys.includes(posterStart)) ? false: true;
    }

    #getnthIndex(str, pat, n){
        var L= str.length, i= -1;
        while(n-- && i++<L){
            i= str.indexOf(pat, i);
            if (i < 0) break;
        }
        return i;
    }

    #capitalizeFirstLetter(val) {
        return String(val).charAt(0).toUpperCase() + String(val).slice(1);
    }

    async #itemCorrect ( {item, srvID = null, libPath = null, level = null} ) {// Correct some item values, and fill out the blanks
        console.log("Ged 3 itemCorrect", JSON.parse(JSON.stringify(item)))
        if (srvID) {
            item.srvID = srvID;
        }
        if (libPath) {
            item.file = this.#getFileName(item.file, libPath);
            item.filePath = this.#getFilePath( { file: item.file });
        }
        let videoResolutionPretty = item.videoResolution;
        if (!isNaN(videoResolutionPretty)) {
            videoResolutionPretty = `${videoResolutionPretty}p`;
        }
        if (item.videoCodec) {
            item.videoCodec = item.videoCodec.toUpperCase();
        }
        switch (item.type) {
            case 'episode':
                item.se = `S${item.parentIndex.toString().padStart(2,'0')}E${item.index.toString().padStart(2,'0')}`;
                item.displayTitle = `${item.grandparentTitle} ${item.se} (${this.#capitalizeFirstLetter(item.type)}) ${videoResolutionPretty} ${item.videoCodec}`;
                break;
            case 'subtitle':
                item.file = `${await this.#getFileNameWithoutExt(item.file)}.${item.languageTag}.${item.format}`;
                switch (level) {
                    case 'episode':
                        item.displayTitle = `${item.grandparentTitle} ${item.se} (${this.#capitalizeFirstLetter(item.type)}) ${item.extendedDisplayTitle}`;
                        break;
                    case 'movie':
                        item.displayTitle = `${item.title} (${this.#capitalizeFirstLetter(item.type)}) ${item.extendedDisplayTitle}`;
                        break;
                    default:
                        console.error("Ged 96 unknown level", level)
                        break;
                }
                break;
            case 'movie':
                item.displayTitle = `${item.title} (${this.#capitalizeFirstLetter(item.type)}) ${videoResolutionPretty} ${item.videoCodec}`;
                break;
            case 'poster':
                console.log("Ged 101 ********* POSTER ITEM CORRECT *************")
                switch (level) {
                    case 'episode':
                        item.displayTitle = `${item.grandparentTitle} ${item.se} (${this.#capitalizeFirstLetter(item.type)}) ${item.subType}`;
                        break;
                    case 'movie':
                        item.displayTitle = `${item.title} (${this.#capitalizeFirstLetter(item.type)}) ${item.subType}`
                        break;
                    case 'show':
                        item.displayTitle = `${item.title} ${this.#capitalizeFirstLetter(level)} (${this.#capitalizeFirstLetter(item.type)}) ${this.#capitalizeFirstLetter(item.subType)}`;
                        break;
                    case 'season':
                        item.displayTitle = `${item.parentTitle} ${item.title} (${this.#capitalizeFirstLetter(item.type)}) ${this.#capitalizeFirstLetter(item.subType)}`;
                        break;
                    default:
                        console.error("Ged 97 unknown level", level)
                        break;
                }
                break;
            case 'show':
                item.displayTitle = `${item.title} ${this.#capitalizeFirstLetter(level)} (${item.type}) ${item.subType}`;
        }
        item.id = `${this.#prefix}${await this.#hashString(item.file)}`;
        console.log("Ged 8 item", item)
        return item
    }

    #setProperties({ item, obj }) { // Populate a fileItem object with a metadata object based on key match
        for ( let key in obj ) {
            if (item.hasOwnProperty(key)) {
                item[key] = obj[key];
            }
        }
        return item;
    }

//#region OLD STUFF
    // *************** OLD Stuff ******************************

    async #getArtist( { response, libPath, srvAddress, srvID, options } ) {  // Get an artist
        let result = [];
        for (let idx=0; idx < response.MediaContainer.Metadata.length; idx++) {
            const metadata = response.MediaContainer.Metadata[idx];
            let path =  this.#normalizePath( await this.#getValue(metadata.Location[0].path) );
            path = path.slice(path.lastIndexOf('/')+1);
            // Now for artist posters
            if (metadata.hasOwnProperty('Image') && (path)) { // We found some posters
                const images = metadata.Image;
                const artist = new fileItem();
                artist.title = metadata.title;
                artist.type = metadata.type;
                artist.srvID = srvID;
                artist.fileName = `${metadata.title}/tmp.jpg`;  // We need a filename for the show, so we just use the title
                result = result.concat(await this.#addPosters5({posters: images, libPath: path, itemSrc: artist, srvID: srvID, options: options}));
            }
            // So time to find albums for this artist
            for (let idxChild=0; idxChild < metadata.Children.Metadata.length; idxChild++){
                const child = metadata.Children.Metadata[idxChild];
                const url = `${srvAddress}${child.key.slice(0, -9)}?${additionalParam}`;
                const album = await fetchUrl(url, srvID);
                result = result.concat( await this.#getAlbum( { response: album, libPath: libPath, srvAddress: srvAddress, srvID: srvID}));
            }
        }
        return result;
    }

    async #getAlbum( { response, libPath, srvAddress, srvID, options } ) {   // Get an album
        let result = [];
        const urlArtistImg = [];
        //const options = await getOptions();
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
    async #getLeafItems( {response, type, libPath, srvID, options}) {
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
                    item.id = `${this.#prefix}${await this.#hashString(item.fileName)}`;
                    //const options = await getOptions();
                    if (item.type === 'track') {  // Only if a track
                        item.grandParentTitle = metadata.grandparentTitle;
                        item.albumTitle = metadata.parentTitle;
                        item.parentTitle = metadata.parentTitle;
                        item.trackNo = metadata.index;
                        item.displayTitle = ` ${item.grandParentTitle} - ${item.albumTitle} - ${item.trackNo.toString().padStart(2,'0')}. ${item.title} (${item.type})`;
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
                                    srtItem.fileName = this.#normalizePath(`${srtItem.fileName.replace(/\.[^/.]+$/, "")}.${stream.languageTag}.${stream.format}`);
                                    srtItem.id = `${this.#prefix}${await this.#hashString(srtItem.fileName)}`;
                                    result.push(srtItem);
                                }
                                break;
                            case 4: // Lyric
                                if (stream.provider === 'com.plexapp.agents.localmedia' && options.lyrics) {  // We found a local Lyric
                                    const lyric = JSON.parse(JSON.stringify(item));
                                    lyric.displayTitle = ` ${item.grandParentTitle} - ${item.albumTitle} - ${item.trackNo.toString().padStart(2,'0')}. ${item.title} (lyric) ${stream.extendedDisplayTitle}`;
                                    lyric.key = stream.key;
                                    lyric.type = 'lyric';
                                    lyric.fileName = this.#normalizePath(`${lyric.fileName.replace(/\.[^/.]+$/, "")}.${stream.format}`);
                                    lyric.id = `${this.#prefix}${await this.#hashString(lyric.fileName)}`;
                                    result.push(lyric);
                                }
                        }
                    }
                }
            }
        }
        return result;
    }

    async #addPosters5({posters, libPath, itemSrc, srvID, ignore=null, options}) {
        let result = [];
        //const options = await getOptions();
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
                item.id = `${this.#prefix}${await this.#hashString(item.fileName)}`;
                result.push(item);
            }
        }
        return result;
    }

    async #addExtras2({extras, libPath, itemSrc, srvID, options}) {
        const result = [];
        if (!extras || extras.length === 0) {
            return result;
        }
        //const options = await getOptions();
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
                        item.id = `${this.#prefix}${await this.#hashString(item.fileName)}`;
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
//#endregion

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
                result = this.#normalizePath(fileName.slice(libPath[idx].length + 1));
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

    #getPath(fileName) {   // Get the image path from a filename
        const normFile = this.#normalizePath(fileName);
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
