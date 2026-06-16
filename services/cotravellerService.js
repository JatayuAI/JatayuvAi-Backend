import * as cotravellerModel from '../models/cotravellerModel.js';

const serviceResult = (success, message, result = null) => ({ success, message, result });

export const addCoTravellerDetails = async (req) => {
  const user_info = req.body;
  const user_id = req.userId;
  if (!user_id || !user_info)
    return serviceResult(false, 'Missing required fields');

  try {
    const createUser = await cotravellerModel.insertCoTravellerRecord(user_id, user_info);

    return serviceResult(true, 'Details inserted successfully', createUser);

  } catch (err) {
    console.error('addCoTravellerDetails error:', err);
    return serviceResult(false, 'Internal Error');
  }
};

export const editCoTravellerDetails = async (req) => {
  const co_id = req.body.id;
  const cotraveller_details = req.body.user_info;
  const user_id = req.userId;
  if (!co_id || !user_id || !cotraveller_details)
    return serviceResult(false, 'Missing required fields');

  try {
    const updateUser = await cotravellerModel.updateCoTravellerRecord(co_id, user_id, cotraveller_details);

    return serviceResult(true, 'Details updated successfully', updateUser);

  } catch (err) {
    console.error('editCoTravellerDetails error:', err);
    return serviceResult(false, 'Internal Error');
  }
};

export const removeCoTravellerDetails = async (req) => {
  const co_id = req.body.id;
  const user_id = req.userId;
  if (!co_id || !user_id)
    return serviceResult(false, 'Missing required fields');

  try {
    const deleteUser = await cotravellerModel.deleteCoTravellerRecord(co_id, user_id);

    return serviceResult(true, 'Deleted successfully', deleteUser);

  } catch (err) {
    console.error('removeCoTravellerDetails error:', err);
    return serviceResult(false, 'Internal Error');
  }
};

export const listCoTravellersDetails = async (req) => {
  const user_id = req.userId;
  if (!user_id)
    return serviceResult(false, 'Cotraveller ID is missing');

  try {
    const getUser = await cotravellerModel.getCoTravellerRecordsByUserId(user_id);

    return serviceResult(true, 'Feteched successfully', getUser);

  } catch (err) {
    console.error('listCoTravellersDetails error:', err);
    return serviceResult(false, 'Internal Error');
  }
};

