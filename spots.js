// Windglass spots: the one file to edit to add or change a spot. Copied from windfoil-alert's config on 2026-12-25;
// nothing links the two, so change a limit in both places if you want the dashboard and the alerts to agree.
// Between the outer square brackets this must stay strict JSON (double quotes, no comments): the updater reads it too.
window.WG_SPOTS = [
  {"id":"ferry","name":"Tsawwassen Ferry Terminal","short":"Ferry Terminal","area":"Tsawwassen","lat":49.0085,"lon":-123.1317,
   "minKt":12,"maxKt":35,"dirs":["NW","WNW","W","WSW","SW","ESE","SE","SSE","S","SSW"],"tide":"07590","minTide":2.74,
   "station":"vtf","stationName":"Environment Canada, ferry terminal","stationUrl":"https://weather.gc.ca/past_conditions/index_e.html?station=vtf",
   "note":"Leeward side of the causeway: flat and gusty on SE/S. The terminal adds 5-8 kt over the open-water reading. Holes near shore.",
   "scene":"ferry","cams":[]},
  {"id":"boundary","name":"Boundary Bay / Centennial","short":"Boundary Bay","area":"Tsawwassen","lat":49.0275,"lon":-123.0370,
   "minKt":14,"maxKt":35,"dirs":["SE"],"tide":"07590","tideFallback":"07795","minTide":2.74,
   "station":"bbw","stationName":"Boundary Bay Weather","stationUrl":"http://www.boundarybayweather.com/current-weather.asp",
   "note":"Shallow bay: needs mid to high tide, about 9 ft or more.",
   "scene":"bay","cams":[
     {"name":"Boundary Bay","img":"https://relay.ozolio.com/pub.api?cmd=poster&oid=CID_OPTQ0000006B","live":"http://www.boundarybayweather.com/","page":"http://www.boundarybayweather.com/"}]},
  {"id":"squamish","name":"Squamish Spit","short":"Squamish Spit","area":"Howe Sound","lat":49.6942,"lon":-123.1553,
   "minKt":18,"maxKt":35,"dirs":["NW"],"tide":"07811","minTide":0,
   "station":"squamish","stationName":"Squamish Windsports","stationUrl":"https://squamishwindsports.com/conditions/","season":"May to October",
   "note":"Summer thermal. The wind station and Spit cameras are seasonal.",
   "scene":"squamish","cams":[
     {"name":"The Spit","img":"cams/squamish-spit.jpg","grab":"https://squamishwindsports.com/conditions/webcams/","grabTitle":"Spit Webcam","page":"https://squamishwindsports.com/conditions/webcams/"},
     {"name":"Honey Hole","img":"cams/squamish-honeyhole.jpg","grab":"https://squamishwindsports.com/conditions/webcams/","grabTitle":"Honey hole Webcam","page":"https://squamishwindsports.com/conditions/webcams/"},
     {"name":"Sea to Sky Gondola","img":"cams/squamish-gondola.jpg","grab":"https://squamishwindsports.com/webcam_sea_to_sky","page":"https://squamishwindsports.com/conditions/webcams/"}]},
  {"id":"nitinat","name":"Nitinat Lake","short":"Nitinat Lake","area":"Vancouver Island","lat":48.806222,"lon":-124.679999,
   "minKt":18,"maxKt":40,"dirs":["NW","WNW","W"],"tide":"","minTide":0,
   "station":"","stationName":"","stationUrl":"https://tempestwx.com/station/180833/",
   "note":"Summer thermal up the lake, stronger with fog on the coast. General weather models usually read low here. No confirmed wind station yet.",
   "scene":"lake","cams":[
     {"name":"Satellite, Pacific NW","img":"https://cdn.star.nesdis.noaa.gov/GOES18/ABI/SECTOR/pnw/GEOCOLOR/1200x1200.jpg","pos":"0% 0%","zoom":2.2,"shift":"6%,24%","page":"https://www.star.nesdis.noaa.gov/GOES/sector.php?sat=G18&sector=pnw"}]},
  {"id":"jericho","name":"Jericho / Spanish Banks","short":"Jericho","area":"Vancouver","lat":49.2756,"lon":-123.2008,
   "minKt":12,"maxKt":35,"dirs":["NW"],"tide":"07795","minTide":0,
   "station":"jsca","stationName":"Jericho Sailing Centre","stationUrl":"https://jsca.bc.ca/services/weather/",
   "note":"Any tide works.",
   "scene":"jericho","cams":[
     {"name":"Jericho Beach","img":"https://player.brownrice.com/snapshot/jscaptz","live":"https://player.brownrice.com/embed/jscaptz","page":"https://jsca.bc.ca/services/steamcam-ptz/"}]}
];
