import { AuthResponse, CommentRequest, Conversation, LoginRequest, Message, MessagesPage, Post, PostsUserDetailData, SearchUser, SendMessageRequest, Story, StoryGroup, StoryViewer, UpdatePostRequest, UserProfile, UserSettings } from "@/types/schema";
import { ApiResponse, RequestType } from "./helpers/serviceConstants";
import { fetchMethod } from "./helpers/fetchMethod";
import { API_ROUTES } from "./helpers/urlConstants";

// --- AUTH ---
export const LoginApi = async (data: LoginRequest): Promise<ApiResponse<AuthResponse>> =>
    await fetchMethod<AuthResponse>(API_ROUTES.AUTH.LOGIN, RequestType.POST, data, true);

export const RefreshTokenApi = async (): Promise<ApiResponse<AuthResponse>> =>
    await fetchMethod<AuthResponse>(API_ROUTES.AUTH.REFRESH, RequestType.POST, {}, true);

// --- FEED / POSTS ---
export const GetFeedApi = async (query?: string): Promise<ApiResponse<PostsUserDetailData>> => {
    let url = API_ROUTES.POSTS.BASE;
    if (query) {
        url += `?${query}`;
    }
    const result = await fetchMethod<PostsUserDetailData>(url, RequestType.GET);
    return result;
};

export const CreatePostApi = async (data: FormData): Promise<ApiResponse<Post>> =>
    await fetchMethod<Post>(API_ROUTES.POSTS.BASE, RequestType.POST, data);

export const DeletePostApi = async (postId: string): Promise<ApiResponse<void>> =>
    await fetchMethod<void>(API_ROUTES.POSTS.BY_ID(postId), RequestType.DELETE);

export const GetUserPostsApi = async (query: string, username: string): Promise<ApiResponse<PostsUserDetailData>> => {
    let url = API_ROUTES.POSTS.BY_USER(username);
    url += `?${query}`;
    return await fetchMethod<PostsUserDetailData>(url, RequestType.GET);
};

export const UpdatePostApi = async (postId: string, data: UpdatePostRequest): Promise<ApiResponse<Post>> =>
    await fetchMethod<Post>(API_ROUTES.POSTS.BY_ID(postId), RequestType.PATCH, data);

// --- INTERACTIONS ---
export const ToggleLikeApi = async (postId: string): Promise<ApiResponse<void>> =>
    await fetchMethod<void>(API_ROUTES.INTERACTIONS.LIKE, RequestType.POST, { postId });

export const AddCommentApi = async (data: CommentRequest): Promise<ApiResponse<Comment>> =>
    await fetchMethod<Comment>(API_ROUTES.INTERACTIONS.COMMENT, RequestType.POST, data);

export const GetCommentsApi = async (postId: string): Promise<ApiResponse<Comment[]>> =>
    await fetchMethod<Comment[]>(API_ROUTES.INTERACTIONS.GET_COMMENTS(postId), RequestType.GET);

// --- CHAT ---
export const GetConversationsApi = async (): Promise<ApiResponse<Conversation[]>> =>
    await fetchMethod<Conversation[]>(API_ROUTES.CHAT.CONVERSATIONS, RequestType.GET);

export const SendMessageApi = async (data: SendMessageRequest): Promise<ApiResponse<Message>> =>
    await fetchMethod<Message>(API_ROUTES.CHAT.MESSAGES, RequestType.POST, data);

export const GetMessagesApi = async (conversationId: string, query?: string): Promise<ApiResponse<MessagesPage>> => {
    let url = API_ROUTES.CHAT.CHAT_ROOM(conversationId);
    if (query) {
        url += `?${query}`;
    }
    return await fetchMethod<MessagesPage>(url, RequestType.GET);
};

export const StartConversationApi = async (recipientId: string): Promise<ApiResponse<Conversation>> =>
    await fetchMethod<Conversation>(API_ROUTES.CHAT.START, RequestType.POST, { recipientId });

export const ClearConversationApi = async (conversationId: string): Promise<ApiResponse<void>> =>
    await fetchMethod<void>(API_ROUTES.CHAT.CLEAR(conversationId), RequestType.POST);

export const DeleteConversationApi = async (conversationId: string): Promise<ApiResponse<void>> =>
    await fetchMethod<void>(API_ROUTES.CHAT.CHAT_ROOM(conversationId), RequestType.DELETE);

// --- USERS ---
export const GetMyProfileApi = async (): Promise<ApiResponse<UserProfile>> =>
    await fetchMethod<UserProfile>(API_ROUTES.USERS.PROFILE, RequestType.GET);

export const GetUserByUserNameApi = async (userId: string): Promise<ApiResponse<UserProfile>> =>
    await fetchMethod<UserProfile>(API_ROUTES.USERS.BY_USERNAME(userId), RequestType.GET);

export const SearchUsersApi = async (query: string): Promise<ApiResponse<SearchUser[]>> =>
    await fetchMethod<SearchUser[]>(`${API_ROUTES.USERS.SEARCH}?query=${query}`, RequestType.GET);

export const GetFollowersApi = async (username: string): Promise<ApiResponse<SearchUser[]>> =>
    await fetchMethod<SearchUser[]>(`${API_ROUTES.USERS.FOLLOWERS(username)}`, RequestType.GET);

export const GetFollowingApi = async (username: string): Promise<ApiResponse<SearchUser[]>> =>
    await fetchMethod<SearchUser[]>(`${API_ROUTES.USERS.FOLLOWING(username)}`, RequestType.GET);

export const UpdateProfileApi = async (data: FormData): Promise<ApiResponse<void>> =>
    await fetchMethod<void>(API_ROUTES.USERS.PROFILE, RequestType.PATCH, data);

export const UpdateSettingsApi = async (data: UserSettings): Promise<ApiResponse<UserSettings>> =>
    await fetchMethod<UserSettings>(API_ROUTES.USERS.SETTINGS, RequestType.PATCH, data);

export const ToggleFollowApi = async (followingId: string): Promise<ApiResponse<void>> =>
    await fetchMethod<void>(API_ROUTES.USERS.FOLLOW, RequestType.POST, { followingId });

// --- STORIES --- 🟢 NEW
export const GetStoriesApi = async (): Promise<ApiResponse<StoryGroup[]>> =>
    await fetchMethod<StoryGroup[]>(API_ROUTES.STORIES.BASE, RequestType.GET);

export const CreateStoryApi = async (data: FormData): Promise<ApiResponse<Story>> =>
    await fetchMethod<Story>(API_ROUTES.STORIES.BASE, RequestType.POST, data);

export const ViewStoryApi = async (storyId: string): Promise<ApiResponse<void>> =>
    await fetchMethod<void>(API_ROUTES.STORIES.VIEW(storyId), RequestType.POST, {});

export const GetStoryViewersApi = async (storyId: string): Promise<ApiResponse<StoryViewer[]>> =>
    await fetchMethod<StoryViewer[]>(API_ROUTES.STORIES.VIEWERS(storyId), RequestType.GET);

export const DeleteStoryApi = async (storyId: string): Promise<ApiResponse<void>> =>
    await fetchMethod<void>(API_ROUTES.STORIES.BY_ID(storyId), RequestType.DELETE);