import * as userModel from '../models/userModel.js';
import supabase from './supabaseClient.js'
import * as emailProvider from './emailProvider.js';

const serviceResult = (success, message, result = null) => ({ success, message, result });

export const getUserData = async (userId) => {
    if (!userId) return serviceResult(false, 'User ID is required');
    const user = await userModel.getUserById(userId);
    if (!user) return serviceResult(false, 'User not found');
    return serviceResult(true, 'User found', { user });
};


export const updateUserDetails = async (req) => {
  const { user_info, user_documents } = req.body;
  const user_id = req.userId;
  if (!user_id || !user_info || !user_documents)
    return serviceResult(false, 'Missing required fields');

  try {
    const updateUser = await userModel.updateUserBasicInfo(user_id, user_info);
    const updatedInfo = await userModel.upsertUserInfo(user_id, user_info);
    const updatedDocs = await userModel.upsertUserDocuments(user_id, user_documents);
    const isComplete = await userModel.checkProfileCompletion(user_id);

    await userModel.updateProfileCompletion(user_id, isComplete);

    return serviceResult(true, 'Details updated successfully', null);

  } catch (err) {
    console.error('updateUserDetails error:', err);
    return serviceResult(false, 'Internal Error');
  }
};


export const getUserDetails = async (data) => {
  const user_id = data.userId;

  try {
    const details = await userModel.getUserDetails(user_id);
    if (!details) return serviceResult(false, 'User not found');

    return serviceResult(true, 'User details fetched successfully', details);
  } catch (err) {
    console.error('getUserDetails service error:', err);
    return serviceResult(false, 'Internal Error');
  }
};

export const mailToUser = async ({ email }) => {
  if (!email)
    return serviceResult(false, 'Email is missing');
  if(!email.includes('@gmail.com'))
    return serviceResult(false, 'Invalid email id');

  const dbPayload = { email, news_letter_subscribed: true };

  try {
    const users = emailProvider.sendEmail(email,'Subscription to Jatayu',`Hi, \nThank you for subscribing to Jatayuv.ai`);

    const { data: existing } = await supabase
      .from('users')
      .select('email')
      .eq('email', email)
      .maybeSingle();

    let data;

    if(existing) 
    {
        const { data: updatedData, error } = await supabase
            .from('users')
            .update({ news_letter_subscribed: true })
            .eq('email', email)
            .select()
            .single();
        if(error) {
            throw error;
        }
        data = updatedData;
    }
    else
    {
        const { data: insertedData, error } = await supabase
            .from('users')
            .insert(dbPayload)
            .select()
            .single();
    
        if(error) {
            throw error;
        }
        data = insertedData;
    }
    return serviceResult(true, 'Subscribed successfully', data);

  } catch (err) {
    console.error(err);
    return serviceResult(false, 'Internal Error');
  }
};

export default { getUserData, getUserDetails, updateUserDetails, mailToUser };
