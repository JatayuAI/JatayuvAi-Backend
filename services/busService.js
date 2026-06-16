import axios from "axios";
import { toDDMMYYYY } from "../utils/dateUtils.js";

export async function getBusLocationId(city) {
  const url = `https://www.abhibus.com/wap/abus-autocompleter/api/v1/results?s=${encodeURIComponent(city)}`;
  const { data } = await axios.get(url);
  if (!data?.length) throw new Error("No bus stop found");
  return data[0].id;
}

export async function getBuses(fromId, toId, jdate) {
  //jdate = toDDMMYYYY(jdate);
  jdate = jdate.split("-").reverse().join("-");
  console.log(`Fetching buses from ID ${fromId} to ID ${toId} on ${jdate}`);  
  
  try {
    const { data } = await axios.post("https://www.abhibus.com/wap/GetBusList", {
      source : "source",
      sourceid: fromId,
      destination : "destination",
      destinationid: toId,
      jdate : jdate,
      prd: "mobile",
      filters: 1
    }, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        "Accept": "application/json, text/plain, */*",
        "Content-Type": "application/json"
      }
    });

    console.log("Bus API response data:", data);
    if(data?.serviceDetailsList?.length == 0) return [];
    
    return data?.serviceDetailsList?.map(b => ({
      busName: b.travelerAgentName + " " + b.busTypeName,
      fare: parseFloat(b.fare),
      serviceNumber: b.serviceNumber,
      departureTime: b.startTimeDateFormat,
      arrivalTime: b.arriveTime,
      availability: b.availableSeats ? "AVAILABLE" : "FULL",
      duration: b.travelTime,
    })) || [];
  } catch (error) {
    console.error(`AbhiBus API blocked the request (Status: ${error.response?.status}). Returning empty buses array to prevent crash.`);
    return []; // Return empty array so the rest of the trip planner continues
  }
}
