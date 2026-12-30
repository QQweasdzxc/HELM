/* HELM voyage patches for the compiled worklog and its settings page. */
(function () {
  'use strict';
  var stylesheet = document.getElementById('helm-voyage-style');
  // Keep the voyage rules after the deferred UIUX styles, as on the original page.
  if (stylesheet) document.head.appendChild(stylesheet);

  /* ECP 匯入檔空白範本（2026-12-30 資安修復）：原 repo 範本含真實舊工時，已刪除。
     範本改由程式即時產生（只有表頭「謄寫區」15 欄、無任何資料列），
     原生匯出 fetch 範本時攔截回傳產生的空白範本，匯出流程與格式不變。 */
  var ECP_TEMPLATE_PARTS = {"docProps/app.xml": "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\n<Properties xmlns=\"http://schemas.openxmlformats.org/officeDocument/2006/extended-properties\"><Application>HELM</Application></Properties>", "docProps/core.xml": "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\n<cp:coreProperties xmlns:cp=\"http://schemas.openxmlformats.org/package/2006/metadata/core-properties\" xmlns:dc=\"http://purl.org/dc/elements/1.1/\" xmlns:dcterms=\"http://purl.org/dc/terms/\" xmlns:xsi=\"http://www.w3.org/2001/XMLSchema-instance\"><dc:title>ECP export template</dc:title><dc:creator>HELM</dc:creator><cp:lastModifiedBy>HELM</cp:lastModifiedBy></cp:coreProperties>", "xl/theme/theme1.xml": "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\r\n<a:theme xmlns:a=\"http://schemas.openxmlformats.org/drawingml/2006/main\" name=\"Office 佈景主題\"><a:themeElements><a:clrScheme name=\"Office\"><a:dk1><a:sysClr val=\"windowText\" lastClr=\"000000\"/></a:dk1><a:lt1><a:sysClr val=\"window\" lastClr=\"FFFFFF\"/></a:lt1><a:dk2><a:srgbClr val=\"0E2841\"/></a:dk2><a:lt2><a:srgbClr val=\"E8E8E8\"/></a:lt2><a:accent1><a:srgbClr val=\"156082\"/></a:accent1><a:accent2><a:srgbClr val=\"E97132\"/></a:accent2><a:accent3><a:srgbClr val=\"196B24\"/></a:accent3><a:accent4><a:srgbClr val=\"0F9ED5\"/></a:accent4><a:accent5><a:srgbClr val=\"A02B93\"/></a:accent5><a:accent6><a:srgbClr val=\"4EA72E\"/></a:accent6><a:hlink><a:srgbClr val=\"467886\"/></a:hlink><a:folHlink><a:srgbClr val=\"96607D\"/></a:folHlink></a:clrScheme><a:fontScheme name=\"Office\"><a:majorFont><a:latin typeface=\"Aptos Display\" panose=\"02110004020202020204\"/><a:ea typeface=\"\"/><a:cs typeface=\"\"/><a:font script=\"Jpan\" typeface=\"游ゴシック Light\"/><a:font script=\"Hang\" typeface=\"맑은 고딕\"/><a:font script=\"Hans\" typeface=\"等线 Light\"/><a:font script=\"Hant\" typeface=\"新細明體\"/><a:font script=\"Arab\" typeface=\"Times New Roman\"/><a:font script=\"Hebr\" typeface=\"Times New Roman\"/><a:font script=\"Thai\" typeface=\"Tahoma\"/><a:font script=\"Ethi\" typeface=\"Nyala\"/><a:font script=\"Beng\" typeface=\"Vrinda\"/><a:font script=\"Gujr\" typeface=\"Shruti\"/><a:font script=\"Khmr\" typeface=\"MoolBoran\"/><a:font script=\"Knda\" typeface=\"Tunga\"/><a:font script=\"Guru\" typeface=\"Raavi\"/><a:font script=\"Cans\" typeface=\"Euphemia\"/><a:font script=\"Cher\" typeface=\"Plantagenet Cherokee\"/><a:font script=\"Yiii\" typeface=\"Microsoft Yi Baiti\"/><a:font script=\"Tibt\" typeface=\"Microsoft Himalaya\"/><a:font script=\"Thaa\" typeface=\"MV Boli\"/><a:font script=\"Deva\" typeface=\"Mangal\"/><a:font script=\"Telu\" typeface=\"Gautami\"/><a:font script=\"Taml\" typeface=\"Latha\"/><a:font script=\"Syrc\" typeface=\"Estrangelo Edessa\"/><a:font script=\"Orya\" typeface=\"Kalinga\"/><a:font script=\"Mlym\" typeface=\"Kartika\"/><a:font script=\"Laoo\" typeface=\"DokChampa\"/><a:font script=\"Sinh\" typeface=\"Iskoola Pota\"/><a:font script=\"Mong\" typeface=\"Mongolian Baiti\"/><a:font script=\"Viet\" typeface=\"Times New Roman\"/><a:font script=\"Uigh\" typeface=\"Microsoft Uighur\"/><a:font script=\"Geor\" typeface=\"Sylfaen\"/><a:font script=\"Armn\" typeface=\"Arial\"/><a:font script=\"Bugi\" typeface=\"Leelawadee UI\"/><a:font script=\"Bopo\" typeface=\"Microsoft JhengHei\"/><a:font script=\"Java\" typeface=\"Javanese Text\"/><a:font script=\"Lisu\" typeface=\"Segoe UI\"/><a:font script=\"Mymr\" typeface=\"Myanmar Text\"/><a:font script=\"Nkoo\" typeface=\"Ebrima\"/><a:font script=\"Olck\" typeface=\"Nirmala UI\"/><a:font script=\"Osma\" typeface=\"Ebrima\"/><a:font script=\"Phag\" typeface=\"Phagspa\"/><a:font script=\"Syrn\" typeface=\"Estrangelo Edessa\"/><a:font script=\"Syrj\" typeface=\"Estrangelo Edessa\"/><a:font script=\"Syre\" typeface=\"Estrangelo Edessa\"/><a:font script=\"Sora\" typeface=\"Nirmala UI\"/><a:font script=\"Tale\" typeface=\"Microsoft Tai Le\"/><a:font script=\"Talu\" typeface=\"Microsoft New Tai Lue\"/><a:font script=\"Tfng\" typeface=\"Ebrima\"/></a:majorFont><a:minorFont><a:latin typeface=\"Aptos Narrow\" panose=\"02110004020202020204\"/><a:ea typeface=\"\"/><a:cs typeface=\"\"/><a:font script=\"Jpan\" typeface=\"游ゴシック\"/><a:font script=\"Hang\" typeface=\"맑은 고딕\"/><a:font script=\"Hans\" typeface=\"等线\"/><a:font script=\"Hant\" typeface=\"新細明體\"/><a:font script=\"Arab\" typeface=\"Arial\"/><a:font script=\"Hebr\" typeface=\"Arial\"/><a:font script=\"Thai\" typeface=\"Tahoma\"/><a:font script=\"Ethi\" typeface=\"Nyala\"/><a:font script=\"Beng\" typeface=\"Vrinda\"/><a:font script=\"Gujr\" typeface=\"Shruti\"/><a:font script=\"Khmr\" typeface=\"DaunPenh\"/><a:font script=\"Knda\" typeface=\"Tunga\"/><a:font script=\"Guru\" typeface=\"Raavi\"/><a:font script=\"Cans\" typeface=\"Euphemia\"/><a:font script=\"Cher\" typeface=\"Plantagenet Cherokee\"/><a:font script=\"Yiii\" typeface=\"Microsoft Yi Baiti\"/><a:font script=\"Tibt\" typeface=\"Microsoft Himalaya\"/><a:font script=\"Thaa\" typeface=\"MV Boli\"/><a:font script=\"Deva\" typeface=\"Mangal\"/><a:font script=\"Telu\" typeface=\"Gautami\"/><a:font script=\"Taml\" typeface=\"Latha\"/><a:font script=\"Syrc\" typeface=\"Estrangelo Edessa\"/><a:font script=\"Orya\" typeface=\"Kalinga\"/><a:font script=\"Mlym\" typeface=\"Kartika\"/><a:font script=\"Laoo\" typeface=\"DokChampa\"/><a:font script=\"Sinh\" typeface=\"Iskoola Pota\"/><a:font script=\"Mong\" typeface=\"Mongolian Baiti\"/><a:font script=\"Viet\" typeface=\"Arial\"/><a:font script=\"Uigh\" typeface=\"Microsoft Uighur\"/><a:font script=\"Geor\" typeface=\"Sylfaen\"/><a:font script=\"Armn\" typeface=\"Arial\"/><a:font script=\"Bugi\" typeface=\"Leelawadee UI\"/><a:font script=\"Bopo\" typeface=\"Microsoft JhengHei\"/><a:font script=\"Java\" typeface=\"Javanese Text\"/><a:font script=\"Lisu\" typeface=\"Segoe UI\"/><a:font script=\"Mymr\" typeface=\"Myanmar Text\"/><a:font script=\"Nkoo\" typeface=\"Ebrima\"/><a:font script=\"Olck\" typeface=\"Nirmala UI\"/><a:font script=\"Osma\" typeface=\"Ebrima\"/><a:font script=\"Phag\" typeface=\"Phagspa\"/><a:font script=\"Syrn\" typeface=\"Estrangelo Edessa\"/><a:font script=\"Syrj\" typeface=\"Estrangelo Edessa\"/><a:font script=\"Syre\" typeface=\"Estrangelo Edessa\"/><a:font script=\"Sora\" typeface=\"Nirmala UI\"/><a:font script=\"Tale\" typeface=\"Microsoft Tai Le\"/><a:font script=\"Talu\" typeface=\"Microsoft New Tai Lue\"/><a:font script=\"Tfng\" typeface=\"Ebrima\"/></a:minorFont></a:fontScheme><a:fmtScheme name=\"Office\"><a:fillStyleLst><a:solidFill><a:schemeClr val=\"phClr\"/></a:solidFill><a:gradFill rotWithShape=\"1\"><a:gsLst><a:gs pos=\"0\"><a:schemeClr val=\"phClr\"><a:lumMod val=\"110000\"/><a:satMod val=\"105000\"/><a:tint val=\"67000\"/></a:schemeClr></a:gs><a:gs pos=\"50000\"><a:schemeClr val=\"phClr\"><a:lumMod val=\"105000\"/><a:satMod val=\"103000\"/><a:tint val=\"73000\"/></a:schemeClr></a:gs><a:gs pos=\"100000\"><a:schemeClr val=\"phClr\"><a:lumMod val=\"105000\"/><a:satMod val=\"109000\"/><a:tint val=\"81000\"/></a:schemeClr></a:gs></a:gsLst><a:lin ang=\"5400000\" scaled=\"0\"/></a:gradFill><a:gradFill rotWithShape=\"1\"><a:gsLst><a:gs pos=\"0\"><a:schemeClr val=\"phClr\"><a:satMod val=\"103000\"/><a:lumMod val=\"102000\"/><a:tint val=\"94000\"/></a:schemeClr></a:gs><a:gs pos=\"50000\"><a:schemeClr val=\"phClr\"><a:satMod val=\"110000\"/><a:lumMod val=\"100000\"/><a:shade val=\"100000\"/></a:schemeClr></a:gs><a:gs pos=\"100000\"><a:schemeClr val=\"phClr\"><a:lumMod val=\"99000\"/><a:satMod val=\"120000\"/><a:shade val=\"78000\"/></a:schemeClr></a:gs></a:gsLst><a:lin ang=\"5400000\" scaled=\"0\"/></a:gradFill></a:fillStyleLst><a:lnStyleLst><a:ln w=\"12700\" cap=\"flat\" cmpd=\"sng\" algn=\"ctr\"><a:solidFill><a:schemeClr val=\"phClr\"/></a:solidFill><a:prstDash val=\"solid\"/><a:miter lim=\"800000\"/></a:ln><a:ln w=\"19050\" cap=\"flat\" cmpd=\"sng\" algn=\"ctr\"><a:solidFill><a:schemeClr val=\"phClr\"/></a:solidFill><a:prstDash val=\"solid\"/><a:miter lim=\"800000\"/></a:ln><a:ln w=\"25400\" cap=\"flat\" cmpd=\"sng\" algn=\"ctr\"><a:solidFill><a:schemeClr val=\"phClr\"/></a:solidFill><a:prstDash val=\"solid\"/><a:miter lim=\"800000\"/></a:ln></a:lnStyleLst><a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst><a:outerShdw blurRad=\"57150\" dist=\"19050\" dir=\"5400000\" algn=\"ctr\" rotWithShape=\"0\"><a:srgbClr val=\"000000\"><a:alpha val=\"63000\"/></a:srgbClr></a:outerShdw></a:effectLst></a:effectStyle></a:effectStyleLst><a:bgFillStyleLst><a:solidFill><a:schemeClr val=\"phClr\"/></a:solidFill><a:solidFill><a:schemeClr val=\"phClr\"><a:tint val=\"95000\"/><a:satMod val=\"170000\"/></a:schemeClr></a:solidFill><a:gradFill rotWithShape=\"1\"><a:gsLst><a:gs pos=\"0\"><a:schemeClr val=\"phClr\"><a:tint val=\"93000\"/><a:satMod val=\"150000\"/><a:shade val=\"98000\"/><a:lumMod val=\"102000\"/></a:schemeClr></a:gs><a:gs pos=\"50000\"><a:schemeClr val=\"phClr\"><a:tint val=\"98000\"/><a:satMod val=\"130000\"/><a:shade val=\"90000\"/><a:lumMod val=\"103000\"/></a:schemeClr></a:gs><a:gs pos=\"100000\"><a:schemeClr val=\"phClr\"><a:shade val=\"63000\"/><a:satMod val=\"120000\"/></a:schemeClr></a:gs></a:gsLst><a:lin ang=\"5400000\" scaled=\"0\"/></a:gradFill></a:bgFillStyleLst></a:fmtScheme></a:themeElements><a:objectDefaults><a:lnDef><a:spPr/><a:bodyPr/><a:lstStyle/><a:style><a:lnRef idx=\"2\"><a:schemeClr val=\"accent1\"/></a:lnRef><a:fillRef idx=\"0\"><a:schemeClr val=\"accent1\"/></a:fillRef><a:effectRef idx=\"1\"><a:schemeClr val=\"accent1\"/></a:effectRef><a:fontRef idx=\"minor\"><a:schemeClr val=\"tx1\"/></a:fontRef></a:style></a:lnDef></a:objectDefaults><a:extraClrSchemeLst/><a:extLst><a:ext uri=\"{05A4C25C-085E-4340-85A3-A5531E510DB2}\"><thm15:themeFamily xmlns:thm15=\"http://schemas.microsoft.com/office/thememl/2012/main\" name=\"Office Theme\" id=\"{2E142A2C-CD16-42D6-873A-C26D2A0506FA}\" vid=\"{1BDDFF52-6CD6-40A5-AB3C-68EB2F1E4D0A}\"/></a:ext></a:extLst></a:theme>", "xl/worksheets/sheet1.xml": "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\n<worksheet xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\"><sheetPr><outlinePr summaryBelow=\"1\" summaryRight=\"1\" /><pageSetUpPr /></sheetPr><dimension ref=\"A1:O1\" /><sheetViews><sheetView tabSelected=\"1\" zoomScaleNormal=\"100\" workbookViewId=\"0\"><selection activeCell=\"A1\" sqref=\"A1:O1\" /></sheetView></sheetViews><sheetFormatPr baseColWidth=\"10\" defaultColWidth=\"16.19921875\" defaultRowHeight=\"22\" customHeight=\"1\" /><cols><col width=\"19.59765625\" bestFit=\"1\" customWidth=\"1\" style=\"2\" min=\"8\" max=\"8\" /></cols><sheetData><row r=\"1\" ht=\"22\" customHeight=\"1\" s=\"2\"><c r=\"A1\" s=\"1\" t=\"inlineStr\"><is><t>編號</t></is></c><c r=\"B1\" s=\"1\" t=\"inlineStr\"><is><t>名稱</t></is></c><c r=\"C1\" s=\"1\" t=\"inlineStr\"><is><t>狀態</t></is></c><c r=\"D1\" s=\"1\" t=\"inlineStr\"><is><t>負責人</t></is></c><c r=\"E1\" s=\"1\" t=\"inlineStr\"><is><t>負責部門</t></is></c><c r=\"F1\" s=\"1\" t=\"inlineStr\"><is><t>活動類型</t></is></c><c r=\"G1\" s=\"1\" t=\"inlineStr\"><is><t>活動描述</t></is></c><c r=\"H1\" s=\"1\" t=\"inlineStr\"><is><t>開始時間</t></is></c><c r=\"I1\" s=\"1\" t=\"inlineStr\"><is><t>結束時間</t></is></c><c r=\"J1\" s=\"1\" t=\"inlineStr\"><is><t>時數</t></is></c><c r=\"K1\" s=\"1\" t=\"inlineStr\"><is><t>任務</t></is></c><c r=\"L1\" s=\"1\" t=\"inlineStr\"><is><t>線索</t></is></c><c r=\"M1\" s=\"1\" t=\"inlineStr\"><is><t>商機</t></is></c><c r=\"N1\" s=\"1\" t=\"inlineStr\"><is><t>專案</t></is></c><c r=\"O1\" s=\"1\" t=\"inlineStr\"><is><t>服務請求</t></is></c></row></sheetData><pageMargins left=\"0.7\" right=\"0.7\" top=\"0.75\" bottom=\"0.75\" header=\"0.3\" footer=\"0.3\" /></worksheet>", "xl/styles.xml": "<styleSheet xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\"><numFmts count=\"0\"/><fonts count=\"3\"><font><name val=\"新細明體\"/><family val=\"2\"/><color indexed=\"8\"/><sz val=\"11\"/><scheme val=\"minor\"/></font><font><name val=\"Microsoft JhengHei\"/><charset val=\"136\"/><family val=\"2\"/><b val=\"1\"/><sz val=\"11\"/></font><font><name val=\"新細明體\"/><charset val=\"136\"/><family val=\"3\"/><sz val=\"9\"/><scheme val=\"minor\"/></font></fonts><fills count=\"2\"><fill><patternFill/></fill><fill><patternFill patternType=\"gray125\"/></fill></fills><borders count=\"1\"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count=\"1\"><xf numFmtId=\"0\" fontId=\"0\" fillId=\"0\" borderId=\"0\" applyAlignment=\"1\"><alignment vertical=\"center\"/></xf></cellStyleXfs><cellXfs count=\"3\"><xf numFmtId=\"0\" fontId=\"0\" fillId=\"0\" borderId=\"0\" applyAlignment=\"1\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\"><alignment vertical=\"center\"/></xf><xf numFmtId=\"0\" fontId=\"1\" fillId=\"0\" borderId=\"0\" applyAlignment=\"1\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\"><alignment horizontal=\"center\"/></xf><xf numFmtId=\"0\" fontId=\"0\" fillId=\"0\" borderId=\"0\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\"/></cellXfs><cellStyles count=\"1\"><cellStyle name=\"一般\" xfId=\"0\" builtinId=\"0\"/></cellStyles><tableStyles count=\"0\" defaultTableStyle=\"TableStyleMedium2\" defaultPivotStyle=\"PivotStyleLight16\"/><colors><indexedColors><rgbColor rgb=\"00000000\"/><rgbColor rgb=\"00FFFFFF\"/><rgbColor rgb=\"00FF0000\"/><rgbColor rgb=\"0000FF00\"/><rgbColor rgb=\"000000FF\"/><rgbColor rgb=\"00FFFF00\"/><rgbColor rgb=\"00FF00FF\"/><rgbColor rgb=\"0000FFFF\"/><rgbColor rgb=\"00000000\"/><rgbColor rgb=\"00FFFFFF\"/><rgbColor rgb=\"00FF0000\"/><rgbColor rgb=\"0000FF00\"/><rgbColor rgb=\"000000FF\"/><rgbColor rgb=\"00FFFF00\"/><rgbColor rgb=\"00FF00FF\"/><rgbColor rgb=\"0000FFFF\"/><rgbColor rgb=\"00800000\"/><rgbColor rgb=\"00008000\"/><rgbColor rgb=\"00000080\"/><rgbColor rgb=\"00808000\"/><rgbColor rgb=\"00800080\"/><rgbColor rgb=\"00008080\"/><rgbColor rgb=\"00C0C0C0\"/><rgbColor rgb=\"00808080\"/><rgbColor rgb=\"009999FF\"/><rgbColor rgb=\"00993366\"/><rgbColor rgb=\"00FFFFCC\"/><rgbColor rgb=\"00CCFFFF\"/><rgbColor rgb=\"00660066\"/><rgbColor rgb=\"00FF8080\"/><rgbColor rgb=\"000066CC\"/><rgbColor rgb=\"00CCCCFF\"/><rgbColor rgb=\"00000080\"/><rgbColor rgb=\"00FF00FF\"/><rgbColor rgb=\"00FFFF00\"/><rgbColor rgb=\"0000FFFF\"/><rgbColor rgb=\"00800080\"/><rgbColor rgb=\"00800000\"/><rgbColor rgb=\"00008080\"/><rgbColor rgb=\"000000FF\"/><rgbColor rgb=\"0000CCFF\"/><rgbColor rgb=\"00CCFFFF\"/><rgbColor rgb=\"00CCFFCC\"/><rgbColor rgb=\"00FFFF99\"/><rgbColor rgb=\"0099CCFF\"/><rgbColor rgb=\"00FF99CC\"/><rgbColor rgb=\"00CC99FF\"/><rgbColor rgb=\"00FFCC99\"/><rgbColor rgb=\"003366FF\"/><rgbColor rgb=\"0033CCCC\"/><rgbColor rgb=\"0099CC00\"/><rgbColor rgb=\"00FFCC00\"/><rgbColor rgb=\"00FF9900\"/><rgbColor rgb=\"00FF6600\"/><rgbColor rgb=\"00666699\"/><rgbColor rgb=\"00969696\"/><rgbColor rgb=\"00003366\"/><rgbColor rgb=\"00339966\"/><rgbColor rgb=\"00003300\"/><rgbColor rgb=\"00333300\"/><rgbColor rgb=\"00993300\"/><rgbColor rgb=\"00993366\"/><rgbColor rgb=\"00333399\"/><rgbColor rgb=\"00333333\"/></indexedColors></colors></styleSheet>", "_rels/.rels": "<Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\"><Relationship Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument\" Target=\"xl/workbook.xml\" Id=\"rId1\"/><Relationship Type=\"http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties\" Target=\"docProps/core.xml\" Id=\"rId2\"/><Relationship Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties\" Target=\"docProps/app.xml\" Id=\"rId3\"/></Relationships>", "xl/workbook.xml": "<workbook xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\"><workbookPr/><bookViews><workbookView visibility=\"visible\" minimized=\"1\" showHorizontalScroll=\"1\" showVerticalScroll=\"1\" showSheetTabs=\"1\" xWindow=\"0\" yWindow=\"660\" windowWidth=\"30240\" windowHeight=\"18260\" tabRatio=\"600\" firstSheet=\"0\" activeTab=\"0\" autoFilterDateGrouping=\"1\"/></bookViews><sheets><sheet xmlns:r=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships\" name=\"謄寫區\" sheetId=\"1\" state=\"visible\" r:id=\"rId1\"/></sheets><definedNames/><calcPr calcId=\"191029\" fullCalcOnLoad=\"1\" iterate=\"1\" iterateCount=\"1\"/></workbook>", "xl/_rels/workbook.xml.rels": "<Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\"><Relationship Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet\" Target=\"/xl/worksheets/sheet1.xml\" Id=\"rId1\"/><Relationship Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles\" Target=\"styles.xml\" Id=\"rId2\"/><Relationship Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme\" Target=\"theme/theme1.xml\" Id=\"rId3\"/></Relationships>", "[Content_Types].xml": "<Types xmlns=\"http://schemas.openxmlformats.org/package/2006/content-types\"><Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/><Default Extension=\"xml\" ContentType=\"application/xml\"/><Override PartName=\"/xl/styles.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml\"/><Override PartName=\"/xl/theme/theme1.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.theme+xml\"/><Override PartName=\"/docProps/core.xml\" ContentType=\"application/vnd.openxmlformats-package.core-properties+xml\"/><Override PartName=\"/docProps/app.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.extended-properties+xml\"/><Override PartName=\"/xl/worksheets/sheet1.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml\"/><Override PartName=\"/xl/workbook.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml\"/></Types>"};
  function ecpTemplateBytes() {
    var enc = new TextEncoder(), chunks = [], central = [], offset = 0;
    var crcTable = ecpTemplateBytes._t;
    if (!crcTable) {
      crcTable = ecpTemplateBytes._t = [];
      for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcTable[n] = c >>> 0; }
    }
    function crc32(bytes) { var c = 0xffffffff; for (var i = 0; i < bytes.length; i++) c = crcTable[(c ^ bytes[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
    Object.keys(ECP_TEMPLATE_PARTS).forEach(function (name) {
      var nameBytes = enc.encode(name), data = enc.encode(ECP_TEMPLATE_PARTS[name]), crc = crc32(data);
      var local = new DataView(new ArrayBuffer(30));
      local.setUint32(0, 0x04034b50, true); local.setUint16(4, 20, true); local.setUint16(6, 0x800, true);
      local.setUint32(14, crc, true); local.setUint32(18, data.length, true); local.setUint32(22, data.length, true);
      local.setUint16(26, nameBytes.length, true);
      chunks.push(new Uint8Array(local.buffer), nameBytes, data);
      var cen = new DataView(new ArrayBuffer(46));
      cen.setUint32(0, 0x02014b50, true); cen.setUint16(4, 20, true); cen.setUint16(6, 20, true); cen.setUint16(8, 0x800, true);
      cen.setUint32(16, crc, true); cen.setUint32(20, data.length, true); cen.setUint32(24, data.length, true);
      cen.setUint16(28, nameBytes.length, true); cen.setUint32(42, offset, true);
      central.push(new Uint8Array(cen.buffer), nameBytes);
      offset += 30 + nameBytes.length + data.length;
    });
    var centralSize = central.reduce(function (s, c) { return s + c.length; }, 0);
    var end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(8, Object.keys(ECP_TEMPLATE_PARTS).length, true);
    end.setUint16(10, Object.keys(ECP_TEMPLATE_PARTS).length, true);
    end.setUint32(12, centralSize, true); end.setUint32(16, offset, true);
    var all = chunks.concat(central, [new Uint8Array(end.buffer)]);
    var total = all.reduce(function (s, c) { return s + c.length; }, 0), out = new Uint8Array(total), pos = 0;
    all.forEach(function (c) { out.set(c, pos); pos += c.length; });
    return out;
  }
  if (!window.__helmEcpTemplateFetch) {
    window.__helmEcpTemplateFetch = true;
    var origFetch = window.fetch.bind(window);
    window.fetch = function (input, init) {
      var url = typeof input === 'string' ? input : (input && input.url) || '';
      if (/(^|\/)worklog\/ecp-export-template\.xlsx($|\?)/.test(url)) {
        return Promise.resolve(new Response(ecpTemplateBytes(), {
          status: 200,
          headers: { 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }
        }));
      }
      return origFetch(input, init);
    };
  }

  var copy = {
    replacements: {
      '正式工時': '工時',
      '原格式ECP月報': '原格式ECP匯入檔',
      '下載 ECP 月報': '下載 ECP 匯入檔'
    },
    logSource: '工時與日曆',
    log: '航行日誌',
    settings: '航行設定',
    leave: '記錄請假',
    leaveName: '假別／請假名稱',
    recordType: '記錄類型',
    relatedTask: '關聯原任務',
    endTime: '結束 ',
    nextDay: '隔天 ',
    exportTitle: 'ECP 匯入檔',
    exportSettings: 'ECP 設定',
    exportDownload: '下載 ECP 匯入檔',
    exportMonth: '目前所選月份：',
    visitLog: '請先回到「航行日誌」頁，再回來下載。'
  };

  function exportNotice(value) {
    if (!/^已產生 \d+ 筆原格式ECP月報。$/.test(value)) return value;
    var source = '原格式ECP月報';
    return value.replace(source, copy.replacements[source]);
  }

  var SUPA = 'https://lenpbbhwxyyfwgvjcozf.supabase.co';
  var ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxlbnBiYmh3eHl5Zndndmpjb3pmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAyOTM1ODksImV4cCI6MjA5NTg2OTU4OX0.TAFfLoMC8Tqr4r7nlAtsOke3YcjBIBmr5fN1a6iwSFQ';
  function session(requireUser) {
    try {
      var s = JSON.parse(localStorage.getItem('zhuge_ai_os_google_auth_session_v1') || 'null');
      if (!s || !s.access_token) return null;
      var p = JSON.parse(atob(s.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      if ((requireUser && !p.sub) || !p.exp || p.exp * 1e3 <= Date.now() + 15e3) return null;
      return { t: s.access_token, u: p.sub };
    } catch (e) { return null; }
  }
  // Settings and navigation
  var OLD = copy.logSource, NEW = copy.log;
  var MONTHLY = /^(20\d{2})(0[1-9]|1[0-2])(.+)$/;

  /* ---------- helpers ---------- */
  function h(tag, props) {
    var e = document.createElement(tag), k, i, c;
    for (k in (props || {})) {
      if (k === 'cls') e.className = props[k];
      else if (k === 'text') e.textContent = props[k];
      else if (k === 'on') { for (var ev in props.on) e.addEventListener(ev, props.on[ev]); }
      else if (props[k] !== undefined && props[k] !== null) e[k] = props[k];
    }
    for (i = 2; i < arguments.length; i++) { c = arguments[i]; if (c == null) continue; e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); }
    return e;
  }
  function api(path, opts) {
    var s = session(true);
    if (!s) return Promise.reject(new Error('登入已過期，請按左側「重新讀取」後再試'));
    opts = opts || {};
    var hd = { apikey: ANON, Authorization: 'Bearer ' + s.t };
    if (opts.body) hd['Content-Type'] = 'application/json';
    if (opts.prefer) hd.Prefer = opts.prefer;
    return fetch(SUPA + '/rest/v1/' + path, { method: opts.method || 'GET', headers: hd, body: opts.body ? JSON.stringify(opts.body) : undefined, credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer' })
      .then(function (r) {
        return r.text().then(function (tx) {
          var j = null; try { j = tx ? JSON.parse(tx) : null; } catch (e) { }
          if (!r.ok) throw new Error('資料庫回應 ' + r.status + (j && j.message ? '：' + j.message : ''));
          return j;
        });
      });
  }
  function me() { var s = session(true); return s ? s.u : null; }
  function thisMonth() { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit' }).format(new Date()).replace('-', ''); }
  function monthly(name) { var m = MONTHLY.exec(name || ''); return m ? { ym: m[1] + m[2], suffix: m[3] } : null; }

  /* ---------- data ---------- */
  var S = { loaded: false, err: '', roles: [], auto: null, profile: null, exp: null, tasks: [], msg: {} };

  function getPref(key) { return api('helm_ui_prefs?pref_key=eq.' + encodeURIComponent(key) + '&select=value').then(function (j) { return j && j[0] ? j[0].value : null; }); }
  function setPref(key, value) {
    var u = me(); if (!u) return Promise.reject(new Error('登入已過期'));
    return api('helm_ui_prefs', { method: 'POST', prefer: 'resolution=merge-duplicates,return=minimal', body: { user_id: u, pref_key: key, value: value, updated_at: new Date().toISOString() } })
      .then(function () { return getPref(key); })
      .then(function (back) { if (JSON.stringify(back) !== JSON.stringify(value)) throw new Error('讀回內容不符，未確認儲存'); return back; });
  }
  function loadAll() {
    var u = me();
    if (!u) { S.err = '登入已過期，請按左側「重新讀取」後再試'; S.loaded = true; return Promise.resolve(); }
    return Promise.all([
      getPref('settings-roles'), getPref('settings-ecp-auto'),
      api('user_work_profiles?user_uuid=eq.' + u + '&select=id,ecp_responsible_person,ecp_department,default_task,task_effective_month'),
      api('user_export_settings?user_uuid=eq.' + u + '&export_profile=eq.ecp&select=id,ecp_owner,ecp_department'),
      api('user_ecp_tasks?user_uuid=eq.' + u + '&select=id,name,is_active,sort_order&order=sort_order.asc,name.asc')
    ]).then(function (r) {
      S.roles = r[0] && Array.isArray(r[0].roles) ? r[0].roles : [];
      S.auto = r[1] && r[1].suffixes && typeof r[1].suffixes === 'object' ? r[1] : null;
      S.profile = r[2] && r[2][0] || null; S.exp = r[3] && r[3][0] || null; S.tasks = r[4] || [];
      S.err = ''; S.loaded = true;
    }).catch(function (e) { S.err = String(e.message || e); S.loaded = true; });
  }
  /* auto switch value for a monthly suffix. Before the user ever saves a switch, a monthly-format task counts as on. */
  function autoOn(suffix) { if (S.auto && Object.prototype.hasOwnProperty.call(S.auto.suffixes, suffix)) return !!S.auto.suffixes[suffix]; return true; }

  /* ---------- monthly generation ---------- */
  var genBusy = false;
  function generate() {
    if (genBusy) return Promise.resolve(false);
    var u = me(); if (!u || !S.loaded || S.err) return Promise.resolve(false);
    var cur = thisMonth(), sfx = {}, ops = [], changed = false;
    S.tasks.forEach(function (t) { var m = monthly(t.name); if (m && t.is_active && autoOn(m.suffix)) sfx[m.suffix] = 1; });
    var plan = [];
    Object.keys(sfx).forEach(function (sf) {
      var name = cur + sf, ex = S.tasks.filter(function (t) { return t.name === name; })[0];
      if (!ex) plan.push({ k: 'add', name: name });
      else if (!ex.is_active) plan.push({ k: 'on', id: ex.id });
    });
    S.tasks.forEach(function (t) { var m = monthly(t.name); if (m && t.is_active && m.ym !== cur && autoOn(m.suffix)) plan.push({ k: 'off', id: t.id }); });
    if (!plan.length) return Promise.resolve(false);
    genBusy = true;
    var chain = Promise.resolve();
    plan.forEach(function (p) {
      chain = chain.then(function () {
        if (p.k === 'add') return api('user_ecp_tasks', { method: 'POST', prefer: 'return=representation', body: { user_uuid: u, name: p.name, is_active: true, sort_order: 0 } });
        return api('user_ecp_tasks?user_uuid=eq.' + u + '&id=eq.' + p.id, { method: 'PATCH', prefer: 'return=representation', body: { is_active: p.k === 'on', updated_at: new Date().toISOString() } });
      });
    });
    return chain.then(function () {
      /* keep the profile default task on the new month when it was the old month of an auto task */
      var pr = S.profile, m = pr && monthly(pr.default_task);
      if (pr && m && m.ym !== cur && sfx[m.suffix]) {
        return api('user_work_profiles?user_uuid=eq.' + u, { method: 'PATCH', prefer: 'return=representation', body: { default_task: cur + m.suffix, task_effective_month: cur.slice(0, 4) + '-' + cur.slice(4), updated_at: new Date().toISOString() } });
      }
    }).then(function () { genBusy = false; return loadAll().then(function () { return true; }); })
      .catch(function (e) { genBusy = false; S.err = '每月自動產生失敗：' + String(e.message || e); return loadAll().then(function () { S.err = S.err || ''; return false; }); });
  }

  /* ---------- rendering ---------- */
  var root = null, navBtn = null;
  function setMsg(key, text, ok) { S.msg[key] = text ? { t: text, ok: !!ok } : null; }
  function msgEl(key) { var m = S.msg[key]; return h('p', { cls: 'hs-msg' + (m && !m.ok ? ' hs-err' : ''), text: m && !m.ok ? m.t : '' }); }

  function taskChoices() {
    var cur = thisMonth(), seen = {}, out = [];
    S.tasks.forEach(function (t) {
      if (!t.is_active) return;
      var m = monthly(t.name); /* 全部任務都可選，不只本月 */
      var key = m ? m.suffix : t.name;
      if (seen[key]) return; seen[key] = 1; out.push({ key: key, label: m ? cur + m.suffix : t.name });
    });
    return out;
  }

  function picker(r, choices, onPick) {
    var opts = [{ key: '', label: '未對應 ECP 任務' }].concat(choices);
    if (r.task && !choices.some(function (c) { return c.key === r.task; })) opts.push({ key: r.task, label: r.task + '（目前不在清單）' });
    var cur = opts.filter(function (o) { return o.key === (r.task || ''); })[0] || opts[0];
    var wrap = h('div', { cls: 'hs-pick' }), menu = null;
    var btn = h('button', { cls: 'hs-pk-btn', type: 'button' }, h('span', { cls: 'hs-pk-t', text: cur.label }), h('span', { cls: 'hs-pk-c' }));
    btn.setAttribute('aria-haspopup', 'listbox'); btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-label', cur.label);
    function items() { return menu ? [].slice.call(menu.querySelectorAll('.hs-pk-it')) : []; }
    function close() {
      if (menu) { menu.remove(); menu = null; }
      btn.setAttribute('aria-expanded', 'false');
      document.removeEventListener('mousedown', outside, true); document.removeEventListener('keydown', key, true);
    }
    function outside(e) { if (!wrap.contains(e.target)) close(); }
    function key(e) {
      if (e.key === 'Escape') { e.preventDefault(); close(); btn.focus(); return; }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault(); var it = items(), i = it.indexOf(document.activeElement);
        i = e.key === 'ArrowDown' ? (i + 1) % it.length : (i <= 0 ? it.length - 1 : i - 1); it[i].focus();
      }
    }
    function open() {
      menu = h('div', { cls: 'hs-pk-menu' }); menu.setAttribute('role', 'listbox');
      opts.forEach(function (o) {
        var sel = o.key === cur.key;
        var it = h('button', { cls: 'hs-pk-it', type: 'button' }, h('span', { cls: 'hs-pk-ck', text: sel ? '✓' : '' }), h('span', { text: o.label }));
        it.setAttribute('role', 'option'); it.setAttribute('aria-selected', sel ? 'true' : 'false');
        it.addEventListener('click', function () { close(); if (o.key !== cur.key) onPick(o.key); });
        menu.appendChild(it);
      });
      wrap.appendChild(menu); btn.setAttribute('aria-expanded', 'true');
      document.addEventListener('mousedown', outside, true); document.addEventListener('keydown', key, true);
      var s0 = items().filter(function (x) { return x.getAttribute('aria-selected') === 'true'; })[0] || items()[0]; if (s0) s0.focus();
    }
    btn.addEventListener('click', function () { if (menu) close(); else open(); });
    wrap.appendChild(btn);
    return wrap;
  }

  function fld(inp) {
    var w = h('span', { cls: 'hs-fld' }), x = h('button', { cls: 'hs-clr', type: 'button', text: '×' });
    x.setAttribute('aria-label', '清除'); x.tabIndex = -1;
    function sync() { w.classList.toggle('hs-has', !!inp.value); }
    inp.addEventListener('input', sync); sync();
    x.addEventListener('mousedown', function (e) { e.preventDefault(); });
    x.addEventListener('click', function () { inp.value = ''; sync(); inp.focus(); });
    w.appendChild(inp); w.appendChild(x); return w;
  }

  function iosAlert(title, okText, onOk) {
    var prev = document.activeElement;
    var ov = h('div', { cls: 'hs-al-ov' }), box = h('div', { cls: 'hs-al' }), ttl = h('div', { cls: 'hs-al-t', text: title });
    box.setAttribute('role', 'alertdialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', title);
    function close() { document.removeEventListener('keydown', key, true); ov.remove(); if (prev && prev.focus && prev.isConnected) prev.focus(); }
    function key(e) { if (e.key === 'Escape') { e.preventDefault(); close(); } else if (e.key === 'Tab') { e.preventDefault(); (document.activeElement === no ? ok : no).focus(); } }
    var no = h('button', { cls: 'hs-al-b', type: 'button', text: '取消' }), ok = h('button', { cls: 'hs-al-b hs-al-d', type: 'button', text: okText });
    no.addEventListener('click', close); ok.addEventListener('click', function () { close(); onOk(); });
    ov.addEventListener('mousedown', function (e) { if (e.target === ov) close(); });
    box.appendChild(ttl); box.appendChild(h('div', { cls: 'hs-al-r' }, no, ok)); ov.appendChild(box);
    document.body.appendChild(ov); document.addEventListener('keydown', key, true); no.focus();
  }

  function rolesCard() {
    var card = h('section', { cls: 'hs-card' }, h('h2', { text: '職務' }),
      h('p', { cls: 'hs-desc', text: '每人填寫自己的職務，一人可有多個；每個職務各自對應 ECP 任務，職務與任務不必一對一。' }));
    var choices = taskChoices();
    S.roles.forEach(function (r) {
      var sel = picker(r, choices, function (key) { saveRoles(S.roles.map(function (x) { return x.id === r.id ? { id: x.id, name: x.name, task: key } : x; }), '職務對應已儲存'); });
      card.appendChild(h('div', { cls: 'hs-role2' },
        h('div', { cls: 'hs-l1' }, h('b', { text: r.name }), h('span', { text: '對應 ECP 任務' }),
          h('button', { cls: 'hs-btn hs-del', text: '移除', on: { click: function () { iosAlert('移除職務「' + r.name + '」？', '移除', function () { saveRoles(S.roles.filter(function (x) { return x.id !== r.id; }), '已移除職務'); }); } } })),
        sel));
    });
    var inp = h('input', { type: 'text', placeholder: '新增職務，例如：倉管', maxLength: 40 });
    var add = function () {
      var v = inp.value.trim(); if (!v) return;
      if (S.roles.some(function (x) { return x.name === v; })) { setMsg('roles', '已有同名職務', false); render(); return; }
      saveRoles(S.roles.concat([{ id: 'r' + Date.now().toString(36), name: v, task: '' }]), '已新增職務');
    };
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') add(); });
    card.appendChild(h('div', { cls: 'hs-add' }, fld(inp), h('button', { cls: 'hs-btn hs-go hw-primary', text: '＋ 新增', on: { click: add } }), msgEl('roles')));
    return card;
  }
  function saveRoles(next, okText) {
    setMsg('roles', '儲存中…', true); render();
    setPref('settings-roles', { roles: next }).then(function (back) { S.roles = back.roles; setMsg('roles', okText + '（已從資料庫讀回確認）', true); render(); })
      .catch(function (e) { setMsg('roles', '儲存失敗：' + String(e.message || e) + '。畫面維持原狀。', false); render(); });
  }


  function ecpCard() {
    var card = h('section', { cls: 'hs-card' }, h('h2', { text: copy.exportSettings }),
      h('p', { cls: 'hs-desc', text: 'ECP 匯出的負責人、負責部門與任務清單，及工時匯入檔。任務為通則，不綁定個人。' }));
    var owner = (S.profile && S.profile.ecp_responsible_person) || (S.exp && S.exp.ecp_owner) || '';
    var dept = (S.profile && S.profile.ecp_department) || (S.exp && S.exp.ecp_department) || '';
    var fo = h('input', { type: 'text', value: owner, maxLength: 60 }), fd = h('input', { type: 'text', value: dept, maxLength: 60 });
    var manual = h('div', null,
      h('div', { cls: 'hs-fields' }, h('label', { text: 'ECP 負責人' }, fld(fo)), h('label', { text: 'ECP 負責部門' }, fld(fd))),
      h('div', { cls: 'hs-add' }, h('button', { cls: 'hs-btn hs-sub', text: '儲存負責人與部門', on: { click: function () { saveIdentity(fo.value.trim(), fd.value.trim()); } } }), msgEl('ident')));
    card.appendChild(manual);
    card.appendChild(h('p', { cls: 'hs-desc', text: 'ECP 任務（共 ' + S.tasks.filter(function (t) { return t.is_active; }).length + ' 個' + '）' }));
    var cur = thisMonth(), shown = 0;
    S.tasks.filter(function (t) { return t.is_active; }).forEach(function (t) {
      var m = monthly(t.name); /* 全部任務顯示，含多個月份/臨時任務 */
      shown++;
      var on = m ? autoOn(m.suffix) : false;
      var sw = h('input', { type: 'checkbox', checked: on, disabled: !m, title: m ? '' : '名稱以 YYYYMM 開頭的任務才能每月自動產生' });
      sw.addEventListener('change', function () { saveAuto(m.suffix, sw.checked); });
      var row = h('div', { cls: 'hs-row' },
        h('div', { cls: 'hs-grow' }, h('b', { text: t.name })),
        h('div', { cls: 'hs-ctl' }, h('label', { cls: 'hs-sw' }, '每月自動產生', sw),
          h('button', { cls: 'hs-btn hs-del', text: '移除', on: { click: function () { iosAlert('移除「' + t.name + '」？', '移除', function () { removeTask(t); }); } } })));
      card.appendChild(row);
    });
    var inp = h('input', { type: 'text', placeholder: '新增 ECP 任務，例如：採購案件處理', maxLength: 80 });
    var add = function () { var v = inp.value.trim(); if (v) addTask(v); };
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') add(); });
    card.appendChild(h('div', { cls: 'hs-add' }, fld(inp), h('button', { cls: 'hs-btn hs-go hw-primary', text: '＋ 新增 ECP 任務', on: { click: add } })));
    var tm = S.msg.tasks; if (tm && !tm.ok) card.appendChild(h('p', { cls: 'hs-msg hs-err', text: tm.t }));
    card.appendChild(buildCard());
    return card;
  }
  function saveIdentity(owner, dept) {
    var u = me();
    if (!owner || !dept) { setMsg('ident', '負責人與負責部門都要填', false); render(); return; }
    setMsg('ident', '儲存中…', true); render();
    var now = new Date().toISOString();
    api('user_work_profiles?user_uuid=eq.' + u, { method: 'PATCH', prefer: 'return=representation', body: { ecp_responsible_person: owner, ecp_department: dept, updated_at: now } })
      .then(function (a) {
        if (!a || a.length !== 1 || a[0].ecp_responsible_person !== owner || a[0].ecp_department !== dept) throw new Error('工作身分讀回不符');
        return api('user_export_settings?user_uuid=eq.' + u + '&export_profile=eq.ecp', { method: 'PATCH', prefer: 'return=representation', body: { ecp_owner: owner, ecp_department: dept, updated_at: now } });
      })
      .then(function (b) {
        if (!b || b.length !== 1 || b[0].ecp_owner !== owner || b[0].ecp_department !== dept) throw new Error('匯出設定讀回不符');
        return loadAll();
      })
      .then(function () { setMsg('ident', '已儲存（工作身分與 ECP 匯出設定都已從資料庫讀回確認）', true); render(); })
      .catch(function (e) { setMsg('ident', '儲存失敗：' + String(e.message || e) + '。請重新整理後確認目前值。', false); return loadAll().then(render); });
  }
  function saveAuto(suffix, on) {
    var cur = S.auto && S.auto.suffixes ? S.auto.suffixes : {};
    var next = {}; Object.keys(cur).forEach(function (k) { next[k] = cur[k]; });
    /* record every monthly suffix currently shown so defaults stay stable after the first save */
    S.tasks.forEach(function (t) { var m = monthly(t.name); if (m && t.is_active && !Object.prototype.hasOwnProperty.call(next, m.suffix)) next[m.suffix] = true; });
    next[suffix] = !!on;
    setMsg('tasks', '儲存中…', true); render();
    setPref('settings-ecp-auto', { suffixes: next }).then(function (back) { S.auto = back; setMsg('tasks', on ? '已開啟每月自動產生' : '已關閉每月自動產生，這個任務變成臨時任務', true); render(); })
      .catch(function (e) { setMsg('tasks', '儲存失敗：' + String(e.message || e), false); loadAll().then(render); });
  }
  function addTask(name) {
    var u = me();
    if (S.tasks.some(function (t) { return t.name === name && t.is_active; })) { setMsg('tasks', '已有同名任務', false); render(); return; }
    setMsg('tasks', '儲存中…', true); render();
    var ex = S.tasks.filter(function (t) { return t.name === name; })[0];
    var p = ex ? api('user_ecp_tasks?user_uuid=eq.' + u + '&id=eq.' + ex.id, { method: 'PATCH', prefer: 'return=representation', body: { is_active: true, updated_at: new Date().toISOString() } })
      : api('user_ecp_tasks', { method: 'POST', prefer: 'return=representation', body: { user_uuid: u, name: name, is_active: true, sort_order: 0 } });
    p.then(function (a) { if (!a || a.length !== 1 || a[0].name !== name || !a[0].is_active) throw new Error('讀回不符'); return loadAll(); })
      .then(function () { setMsg('tasks', '已新增任務「' + name + '」（已讀回確認）', true); render(); })
      .catch(function (e) { setMsg('tasks', '新增失敗：' + String(e.message || e), false); return loadAll().then(render); });
  }
  function removeTask(t) {
    var u = me();
    setMsg('tasks', '儲存中…', true); render();
    api('user_ecp_tasks?user_uuid=eq.' + u + '&id=eq.' + t.id, { method: 'PATCH', prefer: 'return=representation', body: { is_active: false, updated_at: new Date().toISOString() } })
      .then(function (a) { if (!a || a.length !== 1 || a[0].is_active !== false) throw new Error('讀回不符'); return loadAll(); })
      .then(function () { setMsg('tasks', '已移除任務「' + t.name + '」（停用，不再出現在清單）；歷史工時紀錄不動', true); render(); })
      .catch(function (e) { setMsg('tasks', '移除失敗：' + String(e.message || e), false); return loadAll().then(render); });
  }


  /* ---------- Google 日曆連結（航行日誌雙向同步） ---------- */
  var GCAL_FN = SUPA + '/functions/v1/worklog-google-sync';
  var GCAL_CB = 'https://qqweasdzxc.github.io/HELM/google-calendar-connect.html';
  function fmtWhen(x) {
    try { return new Date(x).toLocaleString('zh-TW', { timeZone: 'Asia/Taipei', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }); }
    catch (e) { return x; }
  }
  var GCAL_INTENT = 'helm-google-calendar-intent-v2';
  var GCAL_MEMBER_SCOPE = 'https://www.googleapis.com/auth/calendar.calendarlist.readonly https://www.googleapis.com/auth/calendar.events.owned';
  function gcalRequest(s, action) {
    return fetch(GCAL_FN, { method: 'POST', headers: { apikey: ANON, Authorization: 'Bearer ' + s.t, 'Content-Type': 'application/json' }, body: JSON.stringify({ action: action }), credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer' })
      .then(function (r) { return r.json().catch(function () { return null; }).then(function (j) { if (!r.ok || !j) throw new Error((j && j.code) || ('HTTP ' + r.status)); return j; }); });
  }
  function loadGcal() {
    var s = session(true);
    if (!s) { S.gcal = { loaded: true, err: '登入已過期' }; return Promise.resolve(); }
    return gcalRequest(s, 'status')
      .then(function (j) { if (j.owner !== s.u) throw new Error('OWNER_MISMATCH'); S.gcal = { loaded: true, owner: j.owner, mode: j.calendarMode || '', status: j.status || 'disconnected', calendarName: j.calendarName || '', lastSyncedAt: j.lastSyncedAt || '', error: j.error || '' }; })
      .catch(function (e) { S.gcal = { loaded: true, err: String(e.message || e) }; });
  }
  function gcalConnect() {
    var s = session(true), g = S.gcal || {};
    if (!s || g.owner !== s.u || (g.mode !== 'captain' && g.mode !== 'member')) return;
    try { sessionStorage.setItem(GCAL_INTENT, JSON.stringify({ kind: 'calendar', owner: s.u, mode: g.mode, at: Date.now() })); }
    catch (_) { setMsg('gcal', '此瀏覽器無法保留連結狀態，請在一般分頁重開 HELM。', false); render(); return; }
    var url = SUPA + '/auth/v1/authorize?provider=google'
      + '&redirect_to=' + encodeURIComponent(GCAL_CB)
      + '&scopes=' + encodeURIComponent(g.mode === 'member' ? GCAL_MEMBER_SCOPE : 'https://www.googleapis.com/auth/calendar')
      + '&access_type=offline&prompt=consent' + (g.mode === 'member' ? '&include_granted_scopes=false' : '');
    window.location.assign(url);
  }
  var gcalDisconnecting = false;
  function gcalDisconnect() {
    var s = session(true), g = S.gcal || {};
    if (!s || s.u !== g.owner || g.mode !== 'member' || g.status !== 'connected' || gcalDisconnecting) return;
    if (!window.confirm('要停止 HELM 與你選的日曆同步嗎？Google 日曆與既有行程會保留。')) return;
    gcalDisconnecting = true; render();
    gcalRequest(s, 'disconnect').then(function (j) {
      if (j.status !== 'disconnected' || j.owner !== s.u) throw new Error('DISCONNECT_UNCONFIRMED');
      return loadGcal();
    }).then(function () { setMsg('gcal', '已停止同步，Google 日曆與既有行程保留。', true); })
      .catch(function (e) { setMsg('gcal', e.message === 'CONNECTION_BUSY' ? '正在同步，請稍後再解除連結。' : '無法確認是否已解除，請重開航行設定確認。', false); return loadGcal(); })
      .finally(function () { gcalDisconnecting = false; render(); });
  }
  function gcalCard() {
    var g = S.gcal || {};
    var card = h('section', { cls: 'hs-card' }, h('h2', { text: 'Google 日曆連結' }),
      h('p', { cls: 'hs-desc', text: g.mode === 'member' ? '授權後，請選一本你擁有的日曆（例如先在 Google 新增「HELM 航行日誌」），HELM 只同步你選的這一本，不碰其他日曆。主日曆和別人分享的日曆不能選。' : '連結後，航行日誌的工時會雙向同步到 Google 日曆：卡片上的日期會排成有時段的事件，事前 10 分鐘提醒；同步在背景進行。' }));
    if (!g.loaded) card.appendChild(h('p', { cls: 'hs-desc', text: '讀取連結狀態中…' }));
    else if (g.err) card.appendChild(h('p', { cls: 'hs-msg hs-err', text: '狀態讀取失敗：' + g.err }));
    else if (g.status === 'connected') {
      card.appendChild(h('p', { cls: 'hs-desc', text: '已連結' + (g.calendarName ? '：' + g.calendarName : '') + (g.lastSyncedAt ? '，最近同步 ' + fmtWhen(g.lastSyncedAt) : '') }));
      if (g.error) card.appendChild(h('p', { cls: 'hs-msg hs-err', text: g.error }));
    } else card.appendChild(h('p', { cls: 'hs-desc', text: '尚未連結。' }));
    if (g.mode === 'member' || g.mode === 'captain') {
      card.appendChild(h('div', { cls: 'hs-add' },
        h('button', { cls: 'hs-btn hs-go hw-primary', disabled: gcalDisconnecting, text: g.status === 'connected' ? '重新連結 Google 日曆' : '連結 Google 日曆', on: { click: gcalConnect } }),
        g.mode === 'member' && g.status === 'connected' ? h('button', { cls: 'hs-btn', disabled: gcalDisconnecting, text: gcalDisconnecting ? '正在解除…' : '解除連結', on: { click: gcalDisconnect } }) : null));
    } else if (g.loaded && !g.err) card.appendChild(h('p', { cls: 'hs-note', text: '此帳號尚未開放 Google 日曆連結。' }));
    var m = S.msg.gcal;
    if (m) { var note = h('p', { cls: m.ok ? 'hs-msg' : 'hs-msg hs-err', text: m.t }); note.setAttribute('role','status'); card.appendChild(note); }
    return card;
  }

  var DRIVE_FN = SUPA + '/functions/v1/helm-member-drive?operation=';
  var DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
  function driveRequest(s, op, body) {
    return fetch(DRIVE_FN + op, {method:'POST',headers:{apikey:ANON,Authorization:'Bearer '+s.t,'Content-Type':'application/json'},body:typeof body==='string'?body:JSON.stringify(body||{}),credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer'})
      .then(function(res){return res.json().then(function(j){if(!res.ok)throw Object.assign(new Error('DRIVE_STATUS_UNAVAILABLE'),{code:j&&j.code});return j;});});
  }
  function loadDrive() {
    var s = session(true);
    if(!s || S.gcal.mode !== 'member') return Promise.resolve();
    return driveRequest(s,'drive-status').then(function(data){S.drive={owner:s.u,status:data.status};}).catch(function(){S.drive={owner:s.u,status:'unavailable'};});
  }
  function connectDrive(){
    var s=session(true), d=S.drive;
    if(!s||!d||d.owner!==s.u||d.status==='unavailable')return;
    try {sessionStorage.setItem(GCAL_INTENT,JSON.stringify({kind:'drive',owner:s.u,mode:'member',at:Date.now()}));}
    catch (_) {setMsg('drive','請在一般瀏覽器分頁重開 HELM 再試。',false);render();return;}
    window.location.assign(SUPA+'/auth/v1/authorize?provider=google&redirect_to='+encodeURIComponent(GCAL_CB)+'&scopes='+encodeURIComponent(DRIVE_SCOPE)+'&access_type=offline&prompt=consent&include_granted_scopes=false');
  }
  var driveBusy=false;
  function disconnectDrive(){
    var s=session(true),d=S.drive;
    if(!s||!d||d.owner!==s.u||d.status!=='connected'||driveBusy||!window.confirm('解除後不會刪除雲端硬碟原檔；之後可重新連結以選取新文件。要解除嗎？'))return;
    driveBusy=true; render();
    driveRequest(s,'drive-disconnect').then(function(data){if(data.status!=='disconnected')throw new Error('DRIVE_STATUS_UNCONFIRMED');return loadDrive();})
      .then(function(){setMsg('drive','已解除連結，Google Drive 檔案保留。',true);})
      .catch(function(){setMsg('drive','無法確認是否解除，請重開航行設定確認。',false);return loadDrive();})
      .finally(function(){driveBusy=false;render();});
  }
  function driveCard(){
    var d=S.drive||{},card=h('section',{cls:'hs-card'},h('h2',{text:'Google 雲端硬碟'}),h('p',{cls:'hs-desc',text:'連結後可從自己的雲端硬碟選擇文件加入知識庫。這次不會變更任務與留言附件的存放位置。'}));
    if(d.status==='unavailable'){card.appendChild(h('p',{cls:'hs-note',text:'目前無法讀取連結狀態。'}));return card;}
    if(!d.status){card.appendChild(h('p',{cls:'hs-note',text:'正在讀取連結狀態…'}));return card;}
    if(d.status==='connected')card.appendChild(h('p',{cls:'hs-desc',text:'已連結，可選擇文件加入知識庫'}));
    if(d.status==='pending')card.appendChild(h('p',{cls:'hs-note',text:'先前未完成，請重新連結。'}));
    card.appendChild(h('div',{cls:'hs-add'},h('button',{cls:'hs-btn hs-go hw-primary',disabled:driveBusy,text:d.status==='connected'?'重新連結 Google 雲端硬碟':'連結 Google 雲端硬碟',on:{click:connectDrive}}),d.status==='connected'?h('button',{cls:'hs-btn',disabled:driveBusy,text:'解除雲端硬碟連結',on:{click:disconnectDrive}}):null));
    var m=S.msg.drive;
    if(m){var p=h('p',{cls:m.ok?'hs-msg':'hs-msg hs-err',text:m.t});p.setAttribute('role','status');card.appendChild(p);}
    return card;
  }
  var pickerBusy=false, gapiPromise=null;
  function loadGapi(){
    if(gapiPromise)return gapiPromise;
    gapiPromise=new Promise(function(resolve,reject){
      var el=document.createElement('script'); el.src='https://apis.google.com/js/api.js'; el.async=true;
      el.onload=function(){try{gapi.load('picker',{callback:resolve,onerror:function(){reject(new Error('GAPI_UNAVAILABLE'));},timeout:10000,ontimeout:function(){reject(new Error('GAPI_TIMEOUT'));}});}catch(e){gapiPromise=null;reject(e);}};
      el.onerror=function(){gapiPromise=null;reject(new Error('GAPI_UNAVAILABLE'));};
      document.head.appendChild(el);
    });
    return gapiPromise;
  }
  function pickKnowledge(){
    var s=session(true), d=S.drive;
    if(!s||!d||d.owner!==s.u||d.status!=='connected'||pickerBusy)return;
    pickerBusy=true; setMsg('kb','正在開啟 Google 檔案選擇…',true); render();
    var cfg=null;
    driveRequest(s,'drive-picker-token').then(function(j){ if(!j||!j.developerKey||!j.appId||!j.accessToken)throw Object.assign(new Error('cfg'),{code:'PICKER_NOT_CONFIGURED'}); cfg=j; return loadGapi(); }).then(function(){
      return new Promise(function(resolve,reject){
        var view=new google.picker.DocsView(google.picker.ViewId.DOCS); view.setSelectFolderEnabled(false);
        var picker=new google.picker.PickerBuilder().setAppId(cfg.appId).setDeveloperKey(cfg.developerKey).setOAuthToken(cfg.accessToken).addView(view).setOrigin(location.origin).enableFeature(google.picker.Feature.MULTISELECT_ENABLED).setMaxItems(5).setCallback(function(data){
          if(data.action===google.picker.Action.PICKED)resolve(data.docs.map(function(x){return x.id;}));
          else if(data.action===google.picker.Action.CANCEL)reject(Object.assign(new Error('cancel'),{code:'PICK_CANCELLED'}));
        }).build();
        picker.setVisible(true);
      });
    }).then(function(ids){
      if(!ids.length||ids.length>5)throw Object.assign(new Error('bad'),{code:'BAD_PICK'});
      setMsg('kb','正在加入選取的文件…',true); render();
      return driveRequest(s,'drive-pick-register',{fileIds:ids}).then(function(j){
        if(j&&j.status==='saved')setMsg('kb','已加入 '+j.imported+' 份文件'+(j.existing?'（'+j.existing+' 份之前已加入）':'')+'。',true);
        else throw new Error('PICK_SAVE_UNCONFIRMED');
      });
    }).catch(function(e){
      var c=e&&e.code;
      setMsg('kb', c==='PICK_CANCELLED' ? '已取消選擇。' : c==='BAD_PICK' ? '一次最多選 5 份文件，這批未加入。' : c==='PICK_UNSUPPORTED_TYPE' ? '目前只支援 Google 文件、純文字或 Markdown；這批未加入，請重新選擇。' : c==='PICK_TOO_LARGE' ? '文件超過大小上限（384KB 文字），這批未加入。' : c==='PICKER_NOT_CONFIGURED' ? '雲端硬碟選擇器尚未完成設定。' : '無法加入文件，請稍後再試。', false);
    }).finally(function(){pickerBusy=false; render();});
  }
  function kbCard() {
    if (S.gcal && S.gcal.mode === 'member') {
      var card=h('section',{cls:'hs-card'},h('h2',{text:'知識庫'}),h('p',{cls:'hs-desc',text:'手動選擇自己的 Google 文件、純文字或 Markdown。HELM 將文字存入你的個人知識庫，不更動原檔，不會自動產生工時建議。'}));
      if(S.drive && S.drive.status==='connected')card.appendChild(h('div',{cls:'hs-add'},h('button',{cls:'hs-btn hs-go hw-primary',disabled:pickerBusy,text:'從 Google Drive 選擇文件',on:{click:pickKnowledge}}),h('span',{cls:'hs-note',text:'一次最多 5 份；只讀你選的檔，不掃整碟。'})));
      else card.appendChild(h('p',{cls:'hs-note',text:'先連結 Google 雲端硬碟，再選擇要加入的文件。'}));
      var m=S.msg.kb;if(m){var status=h('p',{cls:m.ok?'hs-msg':'hs-msg hs-err',text:m.t});status.setAttribute('role','status');card.appendChild(status);}
      return card;
    }
    return h('section', { cls: 'hs-card' }, h('h2', { text: '知識庫' }),
      h('p', { cls: 'hs-desc', text: '文件放在你的 Google Drive，系統讀取後列出這個職務的工作；跨文件合併重複的工作，成為航行日誌的工時建議卡。' }),
      h('div', { cls: 'hs-steps' }, h('span', { text: '1 文件放在 Google Drive（原檔不動）' }), h('span', { text: '2 系統讀取列出工作' }), h('span', { text: '3 跨文件合併去重' }), h('span', { text: '4 成為工時建議卡' })),
      h('div', { cls: 'hs-note', text: '知識庫這一塊尚未接上資料，會在下一階段完成（先確認 Google Drive 授權）。目前不顯示任何示範資料。' }));
  }


  function render() {
    if (!root) return;
    /* 正在設定頁輸入時不整區重繪，延後到閒置，避免清掉未存的輸入。 */
    var ae = document.activeElement;
    if (ae && root.contains(ae) && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName) && window.HelmRefresh) {
      window.HelmRefresh.whenIdle('voyage-settings', render);
      return;
    }
    var main = root.querySelector('main'); if (!main) return;
    var keepScroll = root.scrollTop;
    while (main.children.length > 1) main.removeChild(main.lastChild);
    if (!S.loaded) return;
    if (S.err) main.appendChild(h('p', { cls: 'hs-msg hs-err', text: S.err }));
    var left = h('div', { cls: 'hs-col' }), right = h('div', { cls: 'hs-col' });
    if (!S.err || S.profile || S.tasks.length) { left.appendChild(rolesCard()); left.appendChild(ecpCard()); }
    right.appendChild(gcalCard());
    if (S.gcal && S.gcal.mode === 'member') right.appendChild(driveCard());
    right.appendChild(kbCard());
    right.appendChild(h('section', { cls: 'hs-card' }, h('h2', { text: '背景重新整理間隔' }), h('p', { cls: 'hs-desc', text: '這是全站設定，已搬到「艦長大小事 → 全站設定」。' }))); 
    main.appendChild(h('div', { cls: 'hs-cols' }, left, right));
    root.scrollTop = keepScroll;
    updateExportCard();
  }

  /* ---------- page + nav wiring ---------- */
  function ensureRoot() {
    var board = document.querySelector('section.tf-board');
    if (!board || !board.parentElement) return null;
    if (!root || !root.isConnected) {
      root = h('section', { id: 'helm-settings', cls: 'tf-board' },
        h('main', { cls: 'hw-page' }, h('header', { cls: 'hw-heading' }, h('div', null, h('h1', { text: '航行設定' })))));
      board.parentElement.insertBefore(root, board.nextSibling);
      if (document.documentElement.classList.contains('helm-settings-open')) render();
    }
    return root;
  }
  function openSettings() {
    if (!ensureRoot()) return;
    document.documentElement.classList.add('helm-settings-open');
    if (navBtn) navBtn.setAttribute('aria-current', 'page');
    setExpanded(true);
    render();
    S.loaded = false; render();
    var pMain = loadAll().then(function () { return generate(); });
    S.drive=null;
    var pGcal = loadGcal().then(loadDrive);
    Promise.all([pMain, pGcal]).then(render);
    /* on phones the nav is a drawer: close it the way the app does (tap its backdrop) */
    var bd = document.querySelector('button.helm-backdrop'); if (bd && bd.getBoundingClientRect().width > 0) bd.click();
  }
  function closeSettings() {
    if (!document.documentElement.classList.contains('helm-settings-open')) return;
    document.documentElement.classList.remove('helm-settings-open');
    if (navBtn) navBtn.removeAttribute('aria-current');
  }
  document.addEventListener('click', function (e) {
    /* ▸/▾ 點點:只展開/收合航行設定,不進航行日誌頁 */
    var chev = e.target && e.target.closest ? e.target.closest('.helm-voyage-chevron') : null;
    if (chev) { e.preventDefault(); e.stopPropagation(); setExpanded(!expanded); return; }
    var t = e.target && e.target.closest ? e.target.closest('aside.tf-nav button, aside.tf-nav a, .helm-topbar button.tf-nav-toggle') : null;
    if (!t || t === navBtn || (navBtn && navBtn.contains(t))) return;
    if (t.classList.contains('tf-nav-toggle')) return;
    closeSettings();
    var cal = calBtn();
    /* 點航行日誌本體:進頁並展開子項;其他導航不自動收合,展開狀態記住 */
    if (cal && (t === cal || cal.contains(t))) setExpanded(true);
  }, true);
  document.addEventListener('keydown', function (e) {
    var cal = calBtn();
    if (!cal || document.activeElement !== cal) return;
    if (e.key === 'ArrowRight' && !expanded) { e.preventDefault(); setExpanded(true); }
    else if (e.key === 'ArrowLeft' && expanded) { e.preventDefault(); setExpanded(false); }
  }, true);

  function rename() {
    var a = document.querySelector('aside.tf-nav');
    if (a) {
      var w = document.createTreeWalker(a, NodeFilter.SHOW_TEXT), n, list = [];
      while ((n = w.nextNode())) if (n.data.indexOf(OLD) >= 0) list.push(n);
      list.forEach(function (x) { x.data = x.data.replace(OLD, NEW); });
    }
    var hs = document.querySelectorAll('.hw-heading h1');
    [].forEach.call(hs, function (x) { if (x.textContent === OLD) x.textContent = NEW; });
    /* 「航行設定」 sub item, directly under 「航行日誌」;▸/▾ 展開收合,狀態依帳號記住 */
    var cal = calBtn();
    if (a && cal) {
      if (!expandedLoaded) { expandedLoaded = true; expanded = loadExpanded(); }
      var chev = cal.querySelector(':scope > .helm-voyage-chevron');
      if (!chev) {
        chev = document.createElement('span');
        chev.className = 'helm-voyage-chevron';
        chev.setAttribute('aria-hidden', 'true');
        cal.appendChild(chev);
      }
      chev.title = expanded ? '收合航行設定' : '展開航行設定';
      cal.setAttribute('aria-expanded', expanded ? 'true' : 'false');
      if (!subWrap || !subWrap.isConnected || !navBtn) {
        navBtn = cal.cloneNode(true);
        navBtn.className = cal.className.replace(/\bhelm-fn\b/g, '').trim() + ' helm-nav-settings';
        navBtn.removeAttribute('aria-current'); navBtn.removeAttribute('style');
        navBtn.textContent = copy.settings;
        navBtn.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); openSettings(); });
        subWrap = h('div', { cls: 'helm-sub-wrap' + (expanded ? ' hs-exp' : '') }, navBtn);
      }
      if (cal.nextSibling !== subWrap) cal.parentNode.insertBefore(subWrap, cal.nextSibling);
      /* same flex order as 航行日誌 (ties keep DOM order, so it stays right below it, also after drag reorder) */
      if (subWrap.style.order !== cal.style.order) subWrap.style.order = cal.style.order;
    }
  }
  var subWrap = null, expanded = false, expandedLoaded = false;
  function expandedKey() {
    var s = session(true);
    return 'helm.voyage-nav-expanded.v1:' + (s && s.u ? s.u : 'anon');
  }
  function loadExpanded() {
    try { return localStorage.getItem(expandedKey()) === '1'; } catch (e) { return false; }
  }
  function calBtn() {
    var a = document.querySelector('aside.tf-nav'); if (!a) return null;
    return [].filter.call(a.children, function (b) { return b.tagName === 'BUTTON' && b.textContent.indexOf(NEW) >= 0 && !b.classList.contains('helm-nav-settings'); })[0] || null;
  }
  function setExpanded(v) {
    expanded = !!v; expandedLoaded = true;
    try { localStorage.setItem(expandedKey(), expanded ? '1' : '0'); } catch (e) {}
    if (subWrap) subWrap.classList.toggle('hs-exp', expanded);
    var cal = calBtn();
    if (cal) {
      cal.setAttribute('aria-expanded', expanded ? 'true' : 'false');
      var chev = cal.querySelector(':scope > .helm-voyage-chevron');
      if (chev) { chev.title = expanded ? '收合航行設定' : '展開航行設定'; }
    }
  }

  /* monthly generation also runs once when the app opens (bounded wait for login, max 20 tries) */
  var bootTries = 0;
  function boot() {
    if (!me()) { if (bootTries++ < 20) setTimeout(boot, 1500); return; }
    loadAll().then(generate).then(function () { if (document.documentElement.classList.contains('helm-settings-open')) render(); });
  }
  setTimeout(boot, 2500);

  // Worklog dialogs
  var CLS = 'helm-endtime-85';
  function two(n) { return (n < 10 ? '0' : '') + n; }
  function updateEndTime(d) {
    var timeInput = d.querySelector('input[type="time"]');
    var tag = d.querySelector('.' + CLS);
    if (!timeInput) { if (tag) tag.remove(); return; }
    var hoursInput = null;
    d.querySelectorAll('label').forEach(function (l) {
      if (!hoursInput && l.textContent.indexOf('時數') === 0) hoursInput = l.querySelector('input[type="number"]');
    });
    var label = timeInput.closest('label');
    if (!label || !hoursInput) { if (tag) tag.remove(); return; }
    var m = /^(\d{2}):(\d{2})$/.exec(timeInput.value || '');
    var h = parseFloat(hoursInput.value);
    var text = '';
    if (m && isFinite(h) && h > 0) {
      var total = parseInt(m[1], 10) * 60 + parseInt(m[2], 10) + Math.round(h * 60);
      var day = Math.floor(total / 1440), mins = total % 1440;
      text = copy.endTime + (day > 0 ? copy.nextDay : '') + two(Math.floor(mins / 60)) + ':' + two(mins % 60);
    }
    if (!text) { if (tag) tag.remove(); return; }
    if (!tag) {
      tag = document.createElement('small');
      tag.className = CLS;
      tag.style.cssText = 'display:block;margin:-4px 0 8px;opacity:.85';
      label.insertAdjacentElement('afterend', tag);
    } else if (tag.previousElementSibling !== label) {
      label.insertAdjacentElement('afterend', tag);
    }
    if (tag.textContent !== text) tag.textContent = text;
  }
  function updateLeaveFields(d) {
    var h2 = d.querySelector('header h2');
    var leaveNew = !!h2 && h2.textContent.trim() === copy.leave;
    d.querySelectorAll('label').forEach(function (l) {
      var t = l.textContent.trim();
      var target = t.indexOf(copy.leaveName) === 0 || t.indexOf(copy.recordType) === 0;
      l.classList.toggle('helm-hide-86', leaveNew && target);
    });
  }

  // Calendar status and export
  var cache = null, at = 0, inflight = null;
  function load() {
    if (cache && Date.now() - at < 60000) return Promise.resolve(cache);
    if (inflight) return inflight;
    var s = session(false);
    if (!s) return Promise.resolve(null);
    inflight = fetch(GCAL_FN, { method: 'POST', headers: { apikey: ANON, Authorization: 'Bearer ' + s.t, 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'status' }), credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer' })
      .then(function (r) { if (!r.ok) throw new Error('x'); return r.json(); })
      .then(function (j) { cache = j || {}; at = Date.now(); inflight = null; return cache; })
      .catch(function () { inflight = null; return null; });
    return inflight;
  }
  function textFor(j) {
    if (!j) return null;
    if (j.status === 'connected') {
      var s = 'Google 日曆已連結' + (j.calendarName ? '：' + j.calendarName : '') + (j.lastSyncedAt ? '，最近同步 ' + fmtWhen(j.lastSyncedAt) : '') + '。';
      if (j.error) s += '最近一次同步有問題：' + j.error;
      return s;
    }
    return 'Google 日曆尚未連結，請到「設定」的 Google 日曆連結卡連結。';
  }
  var busy = false;
  function updateSyncStatus() {
    if (busy) return;
    var p = document.querySelector('.hw-page .hw-sync + p');
    if (!p || p.getAttribute('data-hig89') === '1') return;
    if (p.textContent.indexOf('同步診斷中') < 0) return;
    busy = true;
    load().then(function (j) {
      busy = false;
      var s = textFor(j);
      var q = document.querySelector('.hw-page .hw-sync + p');
      if (s && q && q.textContent.indexOf('同步診斷中') >= 0) { q.setAttribute('data-hig89', '1'); q.textContent = s; }
    });
  }
  function origBtn() {
    var bs = document.querySelectorAll('.hw-page .hw-monthline button');
    for (var i = 0; i < bs.length; i++) if ((bs[i].textContent || '').indexOf('下載 ECP') >= 0) return bs[i];
    return null;
  }
  function statText() {
    var m = document.querySelector('.hw-page .hw-monthline > span');
    return m ? m.textContent.trim() : '';
  }
  function setLine(card) {
    var s = statText();
    var line = card.querySelector('.hig91-stat');
    var value = s ? copy.exportMonth + s : copy.visitLog;
    if (line.textContent !== value) line.textContent = value;
  }
  /* 硬護欄（2026-12-30 使用者定案）：非請假工時一定要關聯 ECP 任務。
   匯入檔下載與本機中繼同步同一套：有關聯缺漏就整批擋下、列出日期＋標題，
   補齊關聯才能下載/同步；請假不用關聯、不擋。檢查不到（null）也擋（fail-closed）。 */
  function missingTaskLabel(e){
    return String(e.work_date||'').slice(5).replace('-','/')+' '+(e.title||'（無名稱）');
  }
  function missingTaskEntries(rows){
    return (rows||[]).filter(function(e){
      return String(e.event_type||'').toUpperCase()!=='LEAVE' &&
        !String(e.ecp_task_name_snapshot||e.task_name||'').trim();
    });
  }
  function missingTaskText(list){
    var shown=list.slice(0,20).join('、');
    return '有 '+list.length+' 筆工時還沒關聯 ECP 任務：'+shown+(list.length>20?'…等':'')+
      '。請先到航行日誌點 ✎ 補上關聯（請假不用），補齊後再試。';
  }
  function monthOf() {
    var m = /(\d{4})-(\d{2})/.exec(statText());
    return m ? [m[1], m[2]] : null;
  }
  function emptyEcp(ym) {
    var s = session(true);
    if (!s || !ym) return Promise.resolve(null);
    var y = +ym[0], mo = +ym[1];
    var from = ym[0] + '-' + ym[1] + '-01';
    var ny = mo === 12 ? y + 1 : y, nm = mo === 12 ? 1 : mo + 1;
    var to = ny + '-' + (nm < 10 ? '0' : '') + nm + '-01';
    var url = SUPA + '/rest/v1/work_entries?user_uuid=eq.' + s.u + '&work_date=gte.' + from + '&work_date=lt.' + to +
      '&status=neq.deleted&deleted_at=is.null&select=work_date,title,ecp_task_name_snapshot,event_type,started_at&order=work_date.asc,started_at.asc,id.asc';
    return fetch(url, { headers: { apikey: ANON, Authorization: 'Bearer ' + s.t }, credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer' })
      .then(function (r) { if (!r.ok) throw new Error('x'); return r.json(); })
      .then(function (rows) {
        if (!Array.isArray(rows)) return null;
        return missingTaskEntries(rows).map(missingTaskLabel);
      })
      .catch(function () { return null; });
  }
  function buildCard() {
    var card = document.createElement('div');
    card.className = 'hs-ecp-import'; card.id = 'hig91-ecp';
    var h2 = document.createElement('p'); h2.className = 'hs-desc';
    var h2b = document.createElement('b'); h2b.textContent = copy.exportTitle; h2.appendChild(h2b);
    var d = document.createElement('p'); d.className = 'hs-desc';
    d.textContent = '下載航行日誌的 ECP 匯入檔（原格式），再到 ECP 匯入。月份跟著航行日誌上選的日期走，一個月用一次即可。不用在 HELM 輸入 ECP 帳密。';
    var stat = document.createElement('p'); stat.className = 'hs-desc hig91-stat';
    var row = document.createElement('div'); row.className = 'hs-add';
    var b = document.createElement('button'); b.type = 'button'; b.className = 'hs-btn hs-go hw-primary'; b.textContent = copy.exportDownload;
    var msg = document.createElement('p'); msg.className = 'hs-msg hig91-msg';
    var warn = document.createElement('p'); warn.className = 'hs-msg hs-err hig91-warn'; warn.style.display = 'none';
    row.appendChild(b); row.appendChild(msg);
    card.appendChild(h2); card.appendChild(d); card.appendChild(stat); card.appendChild(row); card.appendChild(warn);
    b.addEventListener('click', function () {
      var o = origBtn();
      setLine(card);
      if (!o) { msg.className = 'hs-msg hs-err hig91-msg'; msg.textContent = copy.visitLog; return; }
      if (o.disabled) { msg.className = 'hs-msg hs-err hig91-msg'; msg.textContent = '資料讀取中或處理中，請稍後再按。'; return; }
      msg.className = 'hs-msg hig91-msg'; msg.textContent = '檢查任務關聯中…'; b.disabled = true;
      warn.style.display = 'none'; warn.textContent = '';
      var checkedMonth = monthOf();
      emptyEcp(checkedMonth).then(function (list) {
        var nowMonth = monthOf();
        if (!checkedMonth || !nowMonth || checkedMonth.join('-') !== nowMonth.join('-')) {
          b.disabled = false;
          msg.className = 'hs-msg hs-err hig91-msg';
          msg.textContent = '檢查期間月份已變更，已擋下下載。請確認月份後再按一次。';
          return;
        }
        if (!list) {
          b.disabled = false;
          msg.className = 'hs-msg hs-err hig91-msg';
          msg.textContent = '無法確認這個月的任務關聯，已擋下下載。請確認已登入、航行日誌月份正確後再試。';
          return;
        }
        if (list.length) {
          b.disabled = false;
          msg.className = 'hs-msg hs-err hig91-msg';
          msg.textContent = '已擋下下載：' + missingTaskText(list);
          warn.textContent = msg.textContent; warn.style.display = '';
          return;
        }
        msg.textContent = '產生中…';
        o.click();
        pollDownload();
      });
      function pollDownload() {
      var t0 = Date.now(), seenBusy = false;
      (function poll() {
        var oo = origBtn();
        if (oo && oo.disabled) seenBusy = true;
        if ((seenBusy && oo && !oo.disabled) || Date.now() - t0 > 20000 || !oo) {
          b.disabled = false;
          var er = document.querySelector('.hw-page .hw-error'), nt = document.querySelector('.hw-page .hw-notice');
          if (er && er.textContent.trim()) { msg.className = 'hs-msg hs-err hig91-msg'; msg.textContent = er.textContent.trim(); }
          else { msg.className = 'hs-msg hig91-msg'; msg.textContent = (nt && exportNotice(nt.textContent.trim())) || '已送出下載。'; }
          return;
        }
        setTimeout(poll, 300);
      })();
      }
    });
    return card;
  }

  /* 航行日誌原「下載 ECP」鈕直點也走同一護欄（capture 攔截，檢查通過才放行原下載） */
  document.addEventListener('click', function (ev) {
    var btn = ev.target && ev.target.closest ? ev.target.closest('.hw-page .hw-monthline button') : null;
    if (!btn || (btn.textContent || '').indexOf('下載 ECP') < 0) return;
    var curMonth = monthOf();
    if (btn.dataset.helmEcpGuardPass && curMonth &&
        btn.dataset.helmEcpGuardPass === curMonth.join('-')) {
      delete btn.dataset.helmEcpGuardPass; /* 單次放行，用完即失效 */
      return;
    }
    ev.preventDefault(); ev.stopPropagation(); ev.stopImmediatePropagation();
    if (btn.disabled) return;
    btn.disabled = true;
    var checkedMonth = curMonth;
    emptyEcp(checkedMonth).then(function (list) {
      btn.disabled = false;
      var old = document.getElementById('helm-ecp-download-guard');
      if (old) old.remove();
      var nowMonth = monthOf();
      if (list && !list.length && checkedMonth && nowMonth &&
          checkedMonth.join('-') === nowMonth.join('-')) {
        btn.dataset.helmEcpGuardPass = checkedMonth.join('-');
        btn.click();
        return;
      }
      if (list && !list.length) list = null; /* 月份已變更，視同無法確認擋下 */
      var note = document.createElement('p');
      note.id = 'helm-ecp-download-guard';
      note.className = 'hs-msg hs-err';
      note.setAttribute('role', 'alert');
      note.textContent = !list
        ? '已擋下下載：無法確認這個月的任務關聯，請確認已登入、月份正確後再試。'
        : '已擋下下載：' + missingTaskText(list);
      var line = document.querySelector('.hw-page .hw-monthline');
      if (line && line.parentElement) line.parentElement.insertBefore(note, line.nextSibling);
    });
  }, true);

  /* ECP 本機中繼：登入＋逐筆同步（帳密只送 127.0.0.1，不進雲端） */
  var ECP_RELAY='http://127.0.0.1:8765';
  var relayRoute=null; /* 偵測成功後記住可行路徑，登入/同步只走這一條，不重送 */
  function relayOnce(base,addrSpace,path,opts){
    var ctl=window.AbortController?new AbortController():null;
    var timer=ctl?setTimeout(function(){ctl.abort();},opts.timeout||12000):null;
    var init={method:opts.method||'GET',headers:{'X-HELM-ECP-Relay':'1'},credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal:ctl?ctl.signal:undefined};
    if(opts.body){init.headers['Content-Type']='application/json';init.body=JSON.stringify(opts.body);}
    if(addrSpace){try{init.targetAddressSpace=addrSpace;}catch(e){}}
    return fetch(base+path,init).then(function(r){if(timer)clearTimeout(timer);
      return r.json().catch(function(){return null;}).then(function(j){
        if(!j)throw new Error('本機中繼回應異常（HTTP '+r.status+'）');
        if(!r.ok&&!(j.done&&j.done.length)&&!(j.failed&&j.failed.length))throw new Error(j.message||('本機中繼回應 '+r.status));
        return j;});},function(e){if(timer)clearTimeout(timer);throw e;});
  }
  function relayFetch(path,opts){
    opts=opts||{};
    if(path!=='/status'||relayRoute){
      var route=relayRoute||{base:ECP_RELAY,addr:'local'};
      return relayOnce(route.base,route.addr,path,opts);
    }
    /* /status 是唯讀偵測，可依序試不同連法；登入/同步不做這種重試，避免重送 */
    var tries=[{base:ECP_RELAY,addr:'local'},{base:ECP_RELAY,addr:null},
               {base:'http://localhost:8765',addr:'local'},{base:'http://localhost:8765',addr:null}];
    var errs=[];
    function attempt(i){
      if(i>=tries.length){
        var e=new Error(errs.join('；'));e.name='RelayUnreachable';throw e;
      }
      return relayOnce(tries[i].base,tries[i].addr,path,opts).then(function(j){
        relayRoute=tries[i];return j;
      },function(e){
        errs.push(tries[i].base.replace('http://','')+(tries[i].addr?'/local':'')+': '+(e&&e.name?e.name+' ':'')+String((e&&e.message)||e));
        return attempt(i+1);
      });
    }
    return attempt(0);
  }
  function relayProbe(){
    /* 不讀內容的探測：分清「中繼沒回應」與「有回應但瀏覽器擋讀取」 */
    return fetch(ECP_RELAY+'/status',{method:'GET',mode:'no-cors',credentials:'omit',cache:'no-store'})
      .then(function(){return '中繼有回應，但瀏覽器擋住 HELM 讀取（區域網路權限或跨站檢查）';},
            function(){return '中繼沒有回應（未安裝、未啟動，或瀏覽器在送出前就擋下）';});
  }
  function fmtTpe(iso){
    var p=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}).formatToParts(new Date(iso));
    var g=function(t){return p.find(function(x){return x.type===t;}).value;};
    return g('year')+'-'+g('month')+'-'+g('day')+' '+g('hour')+':'+g('minute');
  }

  /* 手動同步（2026-12-30 使用者改定案）：不要自己嘗試同步。
     工時新增／編輯／刪除與登入都不自動送；只有使用者按「同步工時到 ECP」才執行一次。
     打卡唯讀查詢維持登入／打開時查一次。失敗不自動展開，膠囊顯示待同步筆數。 */
  var relaySyncBusy=false;
  function syncPendingToRelay(report){
    report=report||function(){};
    if(relaySyncBusy)return Promise.resolve({ok:true,skipped:'busy',message:''});
    var sess=session(true);
    if(!sess){var m0='HELM 登入已過期，請重新整理。';report(m0,true);return Promise.resolve({ok:false,message:m0});}
    relaySyncBusy=true;
    report('讀取待同步工時…');
    return Promise.all([
      api('work_entries?user_uuid=eq.'+sess.u+'&work_date=gte.2026-12-01&deleted_at=is.null&status=neq.deleted&select=id,title,work_date,started_at,ended_at,hours,event_type,ecp_task_name_snapshot&order=work_date.asc,started_at.asc&limit=500'),
      api('helm_ecp_sync_bindings?user_uuid=eq.'+sess.u+'&select=entry_id')
    ]).then(function(res){
      var done={};(res[1]||[]).forEach(function(b){done[b.entry_id]=1;});
      var pendingRaw=(res[0]||[]).filter(function(e){return !done[e.id];});
      var missing=missingTaskEntries(pendingRaw);
      if(missing.length){
        var mg='已擋下同步，一筆都沒送：'+missingTaskText(missing.map(missingTaskLabel));
        ecpCapsule.pending=pendingRaw.length;ecpCapsule.failed=true;renderEcpCapsule();report(mg,true);return {ok:false,message:mg};
      }
      var pending=pendingRaw.slice(0,200).map(function(e){
        var start=e.started_at||(e.work_date+'T09:00:00+08:00');
        var hours=Math.max(0.5,Number(e.hours)||1);
        var end=e.ended_at&&new Date(e.ended_at)>new Date(start)?e.ended_at:new Date(new Date(start).getTime()+hours*36e5).toISOString();
        return {id:e.id,title:e.title||'工時',start:fmtTpe(start),end:fmtTpe(end),hours:hours,event_type:e.event_type||'',task_name:e.ecp_task_name_snapshot||''};
      });
      if(!pending.length){ecpCapsule.pending=0;ecpCapsule.failed=false;renderEcpCapsule();report('沒有待同步工時，都已同步過。');return {ok:true,skipped:'none',message:''};}
      ecpCapsule.pending=pending.length;renderEcpCapsule();report('逐筆慢速同步中（共 '+pending.length+' 筆，間隔隨機拉長，請勿重按）…');
      return relayFetch('/sync',{method:'POST',timeout:pending.length*25000+60000,body:{entries:pending}}).then(function(j){
        var writes=(j.done||[]).map(function(d){
          return api('helm_ecp_sync_bindings',{method:'POST',prefer:'resolution=merge-duplicates,return=minimal',
            body:{entry_id:d.entry_id,user_uuid:sess.u,ecp_entity_id:d.ecp_entity_id,status:'synced',task_state:d.task_state}});
        });
        return Promise.all(writes).then(function(){
          var failed=(j.failed&&j.failed.length)?j.failed:[];
          var titles={};pending.forEach(function(e){titles[e.id]=e.start.slice(0,10)+'「'+e.title+'」';});
          var detail=failed.map(function(f){return (titles[f.entry_id]||'一筆工時')+'：'+(f.error||'ECP 未接受');}).join('；');
          var msg=(j.message||'同步完成')+(detail?'；失敗：'+detail:'')+'。重新整理航行日誌看百分比。';
          report(msg,!!failed.length);
          ecpCapsule.pending=failed.length;ecpCapsule.failed=!!failed.length;renderEcpCapsule();return {ok:!failed.length,message:failed.length?msg:''};
        });
      });
    }).catch(function(e){
      var m='同步未完成：'+String((e&&e.message)||e)+'。已停止，不會自動重試。';
      ecpCapsule.failed=true;renderEcpCapsule();report(m,true);return {ok:false,message:m};
    }).then(function(r){relaySyncBusy=false;return r;});
  }

  /* 縮小狀態膠囊（2026-12-30 使用者拍板）：⚓＋今日打卡＋待同步筆數＋已登入綠點 */
  var ecpCapsule={loggedIn:false,punch:'',pending:null,failed:false};
  function renderEcpCapsule(){
    var fab=document.getElementById('helm-ecp-fab');if(!fab)return;
    var parts=['⚓'];
    if(ecpCapsule.punch)parts.push(ecpCapsule.punch);
    if(ecpCapsule.pending!=null)parts.push('待同步 '+ecpCapsule.pending);
    fab.innerHTML='<span aria-hidden="true" style="width:9px;height:9px;border-radius:50%;flex:0 0 auto;background:'+(ecpCapsule.failed?'#ff453a':ecpCapsule.loggedIn?'#34c759':'rgba(127,127,127,.55)')+'"></span><span>'+parts.join(' · ')+'</span>';
    fab.title='ECP 登入同步'+(ecpCapsule.loggedIn?'（已登入）':'（未登入）');
  }
  /* 中繼下載入口（2026-12-30 第1批）：安裝包只存雲端私有表，RPC 驗航行日誌開關才給，
     不放公開靜態路徑；Mac／Windows 同版 v5（閒置30分鐘自動登出）。 */
  var ECP_RELAY_VERSION='v5';
  function downloadRelayPackage(platform,btn,say){
    var bridge=window.__helmAccessBridge;
    if(!bridge||!bridge.rpc){say('下載通道尚未就緒，請重新整理 HELM 後再試。',true);return;}
    btn.disabled=true;say('準備下載中繼安裝包（'+ECP_RELAY_VERSION+'）…');
    bridge.rpc('helm_ecp_relay_package_v1',{p_platform:platform}).then(function(r){
      if(!r||!r.base64)throw new Error('安裝包尚未備齊');
      var bin=atob(r.base64),bytes=new Uint8Array(bin.length);
      for(var i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
      var url=URL.createObjectURL(new Blob([bytes],{type:'application/zip'}));
      var a=document.createElement('a');a.href=url;a.download=r.filename||('helm-ecp-relay-'+ECP_RELAY_VERSION+'-'+platform+'.zip');
      document.body.appendChild(a);a.click();a.remove();
      setTimeout(function(){URL.revokeObjectURL(url);},4000);
      say('已下載 '+(r.filename||'中繼安裝包')+'（'+(r.version||ECP_RELAY_VERSION)+'）。解壓縮後雙擊安裝檔，裝完回來按「重新偵測」。');
    }).catch(function(e){
      say('下載未完成：'+String((e&&e.message)||e)+'。請確認航行日誌功能已開啟，再試一次。',true);
    }).then(function(){btn.disabled=false;});
  }
  function buildRelayPanel(){
    var card=document.createElement('div');card.className='hs-ecp-import';card.id='helm-ecp-relay';
    card.innerHTML='<p class="hs-desc"><b>ECP 登入同步（本機中繼）</b></p>'+
      '<p class="hs-desc">帳密只送這台電腦的背景中繼、只放記憶體，不進雲端；公司內網才登入，登入後閒置 30 分鐘自動登出。工時不會自動同步；按「同步工時到 ECP」才逐筆慢速送出一次，失敗立即停。</p>';
    var dl=document.createElement('div');dl.className='hs-add helm-ecp-download';
    var dlLabel=document.createElement('span');dlLabel.className='hs-desc';
    dlLabel.textContent='第一次用／換新版：下載本機中繼 '+ECP_RELAY_VERSION+'（Mac／Windows 同版）';
    var dlMac=document.createElement('button');dlMac.type='button';dlMac.className='hs-btn';dlMac.textContent='⬇ Mac 版 '+ECP_RELAY_VERSION;
    var dlWin=document.createElement('button');dlWin.type='button';dlWin.className='hs-btn';dlWin.textContent='⬇ Windows 版 '+ECP_RELAY_VERSION;
    dl.appendChild(dlLabel);dl.appendChild(dlMac);dl.appendChild(dlWin);
    var dlNote=document.createElement('p');dlNote.className='hs-desc';
    dlNote.textContent='安裝：解壓縮後雙擊安裝檔（Mac：安裝.command／Windows：安裝.bat），約 1 分鐘、不用管理員權限，之後開機自動在背景跑；Windows 若提示沒有 Python，照畫面安裝後再雙擊一次。';
    card.appendChild(dl);card.appendChild(dlNote);
    var row=document.createElement('div');row.className='hs-add';
    var u=document.createElement('input');u.type='text';u.placeholder='ECP 登入名稱';u.autocomplete='username';
    try{u.value=localStorage.getItem('helm-ecp-username')||'';}catch(e){}
    var pw=document.createElement('input');pw.type='password';pw.placeholder='密碼';pw.autocomplete='current-password';
    var login=document.createElement('button');login.type='button';login.className='hs-btn hs-go hw-primary';login.textContent='登入 ECP';
    var sync=document.createElement('button');sync.type='button';sync.className='hs-btn hs-go hw-primary';sync.textContent='同步工時到 ECP';
    var msg=document.createElement('p');msg.className='hs-msg';
    var punchLine=document.createElement('p');punchLine.className='hs-msg helm-ecp-punch';
    var logout=document.createElement('button');logout.type='button';logout.className='hs-btn';logout.textContent='登出／重新登入';logout.style.display='none';
    logout.addEventListener('click',function(){logout.disabled=true;
      relayFetch('/logout',{method:'POST',timeout:12000,body:{}}).catch(function(){})
      .then(function(){logout.disabled=false;ecpCapsule.loggedIn=false;renderEcpCapsule();check();});});
    var recheck=document.createElement('button');recheck.type='button';recheck.className='hs-btn';recheck.textContent='重新偵測';
    recheck.addEventListener('click',function(){check();});
    row.appendChild(u);row.appendChild(pw);row.appendChild(login);row.appendChild(sync);row.appendChild(logout);row.appendChild(recheck);
    card.appendChild(row);card.appendChild(punchLine);card.appendChild(msg);
    function say(t,err){msg.className='hs-msg'+(err?' hs-err':'');msg.textContent=t;}
    dlMac.addEventListener('click',function(){downloadRelayPackage('mac',dlMac,say);});
    dlWin.addEventListener('click',function(){downloadRelayPackage('windows',dlWin,say);});
    function refreshPendingCount(){
      var sess=session(true);if(!sess)return;
      Promise.all([
        api('work_entries?user_uuid=eq.'+sess.u+'&work_date=gte.2026-12-01&deleted_at=is.null&status=neq.deleted&select=id&limit=500'),
        api('helm_ecp_sync_bindings?user_uuid=eq.'+sess.u+'&select=entry_id')
      ]).then(function(res){
        var done={};(res[1]||[]).forEach(function(b){done[b.entry_id]=1;});
        ecpCapsule.pending=(res[0]||[]).filter(function(e){return !done[e.id];}).length;
        if(!ecpCapsule.pending)ecpCapsule.failed=false;
        renderEcpCapsule();
      }).catch(function(){});
    }
    function check(){
      say('偵測本機中繼中…');
      return relayFetch('/status',{timeout:12000}).then(function(st){
        ecpCapsule.loggedIn=!!(st.intranet&&st.has_credential);renderEcpCapsule();
        var showLogin=!ecpCapsule.loggedIn;
        u.style.display=showLogin?'':'none';pw.style.display=showLogin?'':'none';
        login.style.display=showLogin?'':'none';logout.style.display=showLogin?'none':'';
        var verNote=st.version===ECP_RELAY_VERSION?'（中繼 '+st.version+'）':'（中繼 '+(st.version||'舊版')+'，建議下載 '+ECP_RELAY_VERSION+' 換新版）';
        say((st.intranet?(st.has_credential?'公司內網 · 已登入，可同步（閒置 30 分鐘自動登出）。':(st.idle_logged_out?'閒置 30 分鐘已自動登出，請重新登入。':'公司內網 · 請輸入帳密登入。')):'已連上本機中繼，但不在公司內網，不登入、不同步。')+verNote,!st.intranet||!!st.idle_logged_out);
        if(st.intranet&&st.has_credential){checkPunch();refreshPendingCount();}
        else if(!st.intranet)sayPunch('⚓ 不在公司內網，不查打卡。',true);
      }).catch(function(e){
        relayProbe().then(function(probe){
          say('未連上本機中繼。'+probe+'。錯誤：'+String((e&&e.message)||e)+'。還沒安裝的話，先用上方按鈕下載 '+ECP_RELAY_VERSION+' 安裝；已安裝的話不用重裝，按「重新偵測」再試；瀏覽器若跳出區域網路詢問，請選允許。',true);
        });
      });
    }
    function sayPunch(t,err){punchLine.className='hs-msg helm-ecp-punch'+(err?' hs-err':'');punchLine.textContent=t;}
    function checkPunch(){
      sayPunch('⚓ 查上班打卡中…（唯讀，不代打卡）');
      return relayFetch('/punch',{method:'POST',timeout:30000,body:{}}).then(function(j){
        var days=(j&&Array.isArray(j.days)&&j.days.length)?j.days
          :(j&&j.morning_at?[{date:j.date,morning_at:j.morning_at,punches:j.todays||[]}]:[]);
        var sess=session(true);
        var write=sess&&days.length?api('helm_ecp_punch_days?user_uuid=eq.'+sess.u+'&work_date=gte.'+days[0].date+'&select=work_date')
          .then(function(rows){
            var have={};(rows||[]).forEach(function(r){have[r.work_date]=1;});
            var missing=days.filter(function(d){return !have[d.date];});
            if(!missing.length)return 0;
            return api('helm_ecp_punch_days',{method:'POST',prefer:'resolution=merge-duplicates,return=minimal',
              body:missing.map(function(d){return {user_uuid:sess.u,work_date:d.date,morning_at:d.morning_at,punches:d.punches||[],checked_at:new Date().toISOString()};})})
              .then(function(){return missing.length;});
          }):Promise.resolve(0);
        return write.then(function(added){
          if(j&&j.morning_at){
            ecpCapsule.punch=j.morning_at;renderEcpCapsule();sayPunch('⚓ 今日上班打卡 '+j.morning_at+'（ECP 查到，已記入航行日誌小錨'+(added>1?'，另補上 '+(added-1)+' 天':'')+'）');
          }else if(added){
            sayPunch('⚓ '+(j&&j.message?j.message:'今天還沒查到上班卡')+'（已補上近 7 天 '+added+' 天小錨；查不到就不猜，不代打卡）',true);
          }else{
            sayPunch('⚓ '+(j&&j.message?j.message:'今天還沒查到上班卡')+'（查不到就不猜，不代打卡）',true);
          }
          return null;
        }).catch(function(){
          sayPunch('⚓ '+(j&&j.morning_at?'今日上班打卡 '+j.morning_at+'（ECP 查到；小錨寫入失敗，重新整理後再開一次）':'小錨寫入失敗，重新整理後再開一次'),true);
          return null;
        });
      }).catch(function(e){
        var m=String((e&&e.message)||e);
        sayPunch('⚓ 查打卡未完成：'+(m==='not found'?'本機中繼是舊版，還沒有查打卡功能，請換新版背景包':m)+'。已停止，不代打卡。',true);
        return null;
      });
    }
    card._helmEcpCheck=check;card._helmEcpSay=say;
    login.addEventListener('click',function(){
      if(!u.value.trim()||!pw.value){say('登入名稱與密碼都要填。',true);return;}
      try{localStorage.setItem('helm-ecp-username',u.value.trim());}catch(e){}
      login.disabled=true;say('登入中…');
      relayFetch('/login',{method:'POST',timeout:20000,body:{u:u.value.trim(),p:pw.value}})
        .then(function(j){return check().then(function(){
          say((j.message||'登入完成。')+' 工時不會自動同步，要送請按「同步工時到 ECP」。');});})
        .catch(function(e){say('登入未完成：'+String(e.message||e)+'。已停止，不會自動重試。',true);})
        .then(function(){login.disabled=false;pw.value='';});
    });
    sync.addEventListener('click',function(){
      sync.disabled=true;
      syncPendingToRelay(say).then(function(){sync.disabled=false;});
    });
    check();
    return card;
  }


  /* 大副雙頁籤融合(2026-12-30 第3批,voyage v27):⚓ 膠囊維持一顆,點開雙頁籤
     「摘要」(大副 mate 摘要,資料來源不變)與「ECP」(登入/同步/下載全保留)。
     預設頁:未登入 ECP、有待同步或同步失敗時開 ECP 頁(先處理要做的事),
     已登入且無待同步/失敗時開摘要頁。開關:mate 關藏摘要頁(後端 RPC 同擋),
     ecp_sync 或 worklog 關藏 ECP 頁(下載 RPC 驗 worklog、工時/綁定走 RLS);
     兩者皆關膠囊不出現。滑鼠離開約 5 秒縮小(同步中/輸入中不縮)、
     失敗不自動展開,維持手動同步定案。 */
  function floatFeatureOn(id){
    try{
      var b=window.__helmAccessBridge;
      if(b&&typeof b.featureEnabled==='function')return b.featureEnabled(id)!==false;
    }catch(e){}
    return true; /* 開關資料未載入先顯示,後端仍擋,不假裝 */
  }
  function mateTabOn(){
    try{ if(typeof window.__helmMateEnabled==='function')return window.__helmMateEnabled()!==false; }catch(e){}
    return floatFeatureOn('mate');
  }
  function ecpTabOn(){ return floatFeatureOn('ecp_sync')&&floatFeatureOn('worklog'); }
  function defaultFloatTab(){
    if(!ecpTabOn())return 'summary';
    if(!mateTabOn())return 'ecp';
    if(ecpCapsule.failed||!ecpCapsule.loggedIn||(ecpCapsule.pending!=null&&ecpCapsule.pending>0))return 'ecp';
    return 'summary';
  }
  function buildFloatingEcp(){
    if(document.getElementById('helm-ecp-fab'))return;
    var fab=document.createElement('button');fab.id='helm-ecp-fab';fab.type='button';
    fab.title='ECP 登入同步';
    fab.style.cssText='position:fixed;right:76px;bottom:18px;z-index:9998;min-height:44px;padding:8px 14px;border-radius:999px;border:1px solid var(--helm-border,#444);background:var(--helm-surface,#1c1c1e);color:var(--helm-text,#fff);font-weight:700;font-size:14px;box-shadow:0 8px 24px rgba(0,0,0,.35);cursor:pointer;display:inline-flex;align-items:center;gap:8px';
    var box=document.createElement('div');box.id='helm-ecp-float';box.hidden=true;
    box.style.cssText='position:fixed;right:16px;bottom:80px;z-index:9998;width:min(380px,calc(100vw - 32px));max-height:calc(100dvh - 112px);overflow:auto;overflow-x:hidden;box-sizing:border-box;padding:16px;border:1px solid var(--helm-border,rgba(127,127,127,.45));border-radius:16px;background:var(--helm-surface,#1c1c1e);color:var(--helm-text,#fff);box-shadow:0 16px 48px rgba(0,0,0,.45)';
    if(!document.getElementById('helm-ecp-float-style')){
      var st=document.createElement('style');st.id='helm-ecp-float-style';
      st.textContent='#helm-ecp-float *{box-sizing:border-box}'
        +'#helm-ecp-float .hs-desc{margin:0 0 8px;font-size:14px;line-height:1.55;color:inherit}'
        +'#helm-ecp-float .hs-add{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 4px}'
        +'#helm-ecp-float input{flex:1 1 140px;min-width:0;min-height:44px;padding:10px 12px;border:1px solid var(--helm-border,rgba(127,127,127,.45));border-radius:10px;background:rgba(127,127,127,.14);color:inherit;font-size:15px}'
        +'#helm-ecp-float button{min-height:44px;padding:10px 14px;border:1px solid var(--helm-border,rgba(127,127,127,.45));border-radius:10px;background:rgba(127,127,127,.16);color:inherit;font-size:14px;font-weight:600;cursor:pointer}'
        +'#helm-ecp-float button:disabled{opacity:.55;cursor:default}'
        +'#helm-ecp-float .hs-msg{margin:8px 0 0;font-size:14px;line-height:1.55;color:inherit;overflow-wrap:anywhere}'
        +'#helm-ecp-float .hs-err{color:#ff9f8a}'
        +'#helm-ecp-float .helm-float-tabs{display:flex;align-items:stretch;gap:4px;margin:0 0 12px;padding:4px;border:1px solid var(--helm-border,rgba(127,127,127,.45));border-radius:12px;background:rgba(127,127,127,.14)}'
        +'#helm-ecp-float .helm-float-tab{flex:1 1 0;min-width:0;height:48px;min-height:48px;padding:0 12px;display:inline-flex;align-items:center;justify-content:center;border:1px solid transparent;border-radius:9px;background:transparent;color:var(--helm-text-muted,var(--helm-muted,inherit));font-size:15px;font-weight:700;line-height:1;white-space:nowrap;cursor:pointer}'
        +'#helm-ecp-float .helm-float-tab[aria-selected="false"]{opacity:.78}'
        +'#helm-ecp-float .helm-float-tab[aria-selected="true"]{background:var(--helm-accent,#317cff);border-color:transparent;color:var(--helm-on-accent,#fff);opacity:1;box-shadow:0 2px 8px rgba(0,0,0,.28)}'
        +'html[data-helm-theme="christmas"] #helm-ecp-float .helm-float-tab[aria-selected="true"]{color:#241a02}'
        +'#helm-ecp-float .helm-float-pane{min-width:0;overflow-x:hidden}';
      document.head.appendChild(st);
    }
    var tabBar=document.createElement('div');tabBar.className='helm-float-tabs';tabBar.setAttribute('role','tablist');
    tabBar.setAttribute('aria-label','大副與 ECP');
    var tabBtns={},panes={},activeTab=null;
    [['summary','摘要'],['ecp','ECP']].forEach(function(pair){
      var b=document.createElement('button');b.type='button';b.className='helm-float-tab';
      b.setAttribute('role','tab');b.setAttribute('data-helm-float-tab',pair[0]);
      b.setAttribute('aria-selected','false');b.textContent=pair[1];
      b.addEventListener('click',function(){showFloatTab(pair[0]);});
      tabBar.appendChild(b);tabBtns[pair[0]]=b;
      var pane=document.createElement('div');pane.className='helm-float-pane';
      pane.setAttribute('role','tabpanel');pane.setAttribute('data-helm-float-pane',pair[0]);
      pane.hidden=true;panes[pair[0]]=pane;
    });
    box.appendChild(tabBar);box.appendChild(panes.summary);box.appendChild(panes.ecp);
    function ensurePane(tab){
      if(tab==='ecp'){
        if(ecpTabOn()&&!panes.ecp.firstChild){panes.ecp.appendChild(buildRelayPanel());return true;}
      }else if(mateTabOn()&&!panes.summary.firstChild){
        if(typeof window.__helmMateMountSummary==='function')window.__helmMateMountSummary(panes.summary);
        else panes.summary.innerHTML='<p class="hs-desc">摘要尚未就緒，請重新整理 HELM 後再試。</p>';
        return true;
      }
      return false;
    }
    function showFloatTab(tab){
      if(tab==='summary'&&!mateTabOn())tab='ecp';
      if(tab==='ecp'&&!ecpTabOn())tab='summary';
      activeTab=tab;ensurePane(tab);
      ['summary','ecp'].forEach(function(t){
        panes[t].hidden=t!==tab;
        tabBtns[t].setAttribute('aria-selected',t===tab?'true':'false');
      });
    }
    function refreshFloatGates(){
      var m=mateTabOn(),e=ecpTabOn();
      tabBtns.summary.style.display=m?'':'none';
      tabBtns.ecp.style.display=e?'':'none';
      tabBar.style.display=(m&&e)?'flex':'none';
      fab.style.display=(m||e)?'inline-flex':'none';
      if(!m&&!e){box.hidden=true;return;}
      if(activeTab==='summary'&&!m)showFloatTab('ecp');
      else if(activeTab==='ecp'&&!e)showFloatTab('summary');
    }
    var shrinkTimer=null;
    function cancelShrink(){if(shrinkTimer){clearTimeout(shrinkTimer);shrinkTimer=null;}}
    function scheduleShrink(){
      cancelShrink();
      shrinkTimer=setTimeout(function(){
        shrinkTimer=null;
        if(relaySyncBusy){scheduleShrink();return;} /* 同步中不縮 */
        if(box.contains(document.activeElement)){scheduleShrink();return;}
        box.hidden=true;
      },5000);
    }
    box.addEventListener('mouseenter',cancelShrink);
    box.addEventListener('mouseleave',scheduleShrink); /* 滑鼠離開約 5 秒自動縮小 */
    window.__helmEcpExpand=function(){
      refreshFloatGates();
      if(!mateTabOn()&&!ecpTabOn())return;
      var ecpJustBuilt=ecpTabOn()?ensurePane('ecp'):false; /* ECP 面板先建好,膠囊/打卡狀態照常偵測 */
      showFloatTab(defaultFloatTab());
      box.hidden=false;cancelShrink();
      var panel=panes.ecp.firstChild;
      if(!ecpJustBuilt&&ecpTabOn()&&panel&&panel._helmEcpCheck)panel._helmEcpCheck();
    };
    fab.addEventListener('click',function(){
      if(box.hidden){window.__helmEcpExpand();}
      else{cancelShrink();box.hidden=true;}
    });
    window.addEventListener('helm-feature-switch-changed',refreshFloatGates);
    window.addEventListener('helm-explicit-feature-gate',refreshFloatGates);
    setInterval(refreshFloatGates,5000); /* 開關資料晚載入/被艦長切換時跟上,只切顯示不重繪內容 */
    document.body.appendChild(box);document.body.appendChild(fab);
    refreshFloatGates();
    renderEcpCapsule();
  }

  function updateExportCard() {
    var r = document.getElementById('helm-settings');
    if (!r) return;
    var ex = r.querySelector('#hig91-ecp');
    if (ex) { if (!ex.querySelector('.hig91-msg').textContent) setLine(ex); if (!r.querySelector('#helm-ecp-relay') && ex.parentElement) ex.parentElement.appendChild(buildRelayPanel()); return; }
    var hs = r.querySelectorAll('h2'), ecp = null;
    for (var i = 0; i < hs.length; i++) if (hs[i].textContent.trim() === copy.exportSettings) { ecp = hs[i].closest('section'); break; }
    if (!ecp || !ecp.parentElement) return;
    var c = buildCard(); setLine(c);
    ecp.appendChild(c);
    if (!r.querySelector('#helm-ecp-relay')) ecp.appendChild(buildRelayPanel());
  }

  /* ECP 本機中繼同步已接通（2026-12-29）：百分比膠囊與打卡小錨恢復顯示。 */

  var worklogSelector = '.hw-page';
  var dialogSelector = 'dialog.hw-dialog';
  var navSelector = 'aside.tf-nav, .hw-heading';
  var targets = worklogSelector + ', ' + dialogSelector + ', ' + navSelector;
  var options = {
    subtree: true, childList: true, characterData: true, attributes: true,
    attributeFilter: ['open', 'value', 'style']
  };
  var frame = 0;
  var navDirty = false;
  var worklogDirty = false;
  var dialogs = new Set();

  function mark(element) {
    if (!element || element.closest('#helm-settings, [data-hig89], .helm-endtime-85, .helm-sub-wrap')) return;
    if (element.closest(navSelector)) navDirty = true;
    if (element.closest(worklogSelector)) worklogDirty = true;
    var dialog = element.closest(dialogSelector);
    if (dialog) dialogs.add(dialog);
  }

  function collect(records) {
    records.forEach(function (record) {
      var target = record.target;
      mark(target.nodeType === Node.ELEMENT_NODE ? target : target.parentElement);
      if (record.type !== 'childList') return;
      record.addedNodes.forEach(function (node) {
        if (node.nodeType !== Node.ELEMENT_NODE || node.closest('#helm-settings')) return;
        mark(node);
        if (!node.closest(targets)) node.querySelectorAll(targets).forEach(mark);
        else node.querySelectorAll(dialogSelector).forEach(mark);
      });
      // The export card follows the original month's text, including unmounts.
      record.removedNodes.forEach(function (node) {
        if (node.nodeType === Node.ELEMENT_NODE &&
            (node.matches(worklogSelector) || node.querySelector(worklogSelector))) worklogDirty = true;
      });
    });
  }

  function updateText(root) {
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    var node;
    var formal = '正式工時';
    while ((node = walker.nextNode())) {
      var pe = node.parentElement;
      if (pe && (pe.isContentEditable || (pe.closest && pe.closest('.ProseMirror,[contenteditable=true],textarea')))) continue;
      var old = node.nodeValue;
      var next = old;
      if (old.indexOf(formal) !== -1) next = old.split(formal).join(copy.replacements[formal]);
      if (node.parentElement.closest('.hw-notice')) next = exportNotice(next);
      if (next !== old) node.nodeValue = next;
    }
    root.querySelectorAll('label:not([data-hig90-hide])').forEach(function (label) {
      var first = label.firstChild;
      if (first && first.nodeType === Node.TEXT_NODE && first.nodeValue === copy.relatedTask &&
          label.querySelector('select')) label.setAttribute('data-hig90-hide', '1');
    });
  }

  function flush() {
    frame = 0;
    collect(observer.takeRecords());
    observer.disconnect();
    try {
      if (navDirty || worklogDirty) rename();
      if (worklogDirty) {
        document.querySelectorAll(worklogSelector).forEach(function (page) {
          if (!page.closest('#helm-settings')) updateText(page);
        });
        updateSyncStatus();
        updateExportCard();
      }
      dialogs.forEach(function (dialog) {
        if (!dialog.isConnected || !dialog.open) return;
        if (!worklogDirty || !dialog.closest(worklogSelector)) updateText(dialog);
        updateLeaveFields(dialog);
        updateEndTime(dialog);
      });
    } finally {
      navDirty = false;
      worklogDirty = false;
      dialogs.clear();
      observer.observe(document.documentElement, options);
    }
  }

  function schedule() {
    if (!frame && (navDirty || worklogDirty || dialogs.size)) frame = requestAnimationFrame(flush);
  }

  var observer = new MutationObserver(function (records) {
    collect(records);
    schedule();
  });
  function dialogEvent(event) {
    var dialog = event.target.closest && event.target.closest(dialogSelector);
    if (dialog) dialogs.add(dialog);
    schedule();
  }
  function start() {
    observer.observe(document.documentElement, options);
    document.addEventListener('input', dialogEvent, true);
    document.addEventListener('change', dialogEvent, true);
    document.addEventListener('click', dialogEvent, true);
    navDirty = true;
    worklogDirty = true;
    document.querySelectorAll(dialogSelector).forEach(function (dialog) { dialogs.add(dialog); });
    schedule();
  }
  function stop() {
    observer.disconnect();
    cancelAnimationFrame(frame);
    frame = 0;
    navDirty = false;
    worklogDirty = false;
    dialogs.clear();
    document.removeEventListener('input', dialogEvent, true);
    document.removeEventListener('change', dialogEvent, true);
    document.removeEventListener('click', dialogEvent, true);
  }
  window.addEventListener('pagehide', stop);
  window.addEventListener('pageshow', function (event) { if (event.persisted) start(); });
  buildFloatingEcp();
  start();
})();
