import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import axios from 'axios';

const Feed = ({ darkMode, setDarkMode }) => {
    const [posts, setPosts] = useState([]);
    const [page, setPage] = useState(1);
    const [hasMore, setHasMore] = useState(false);
    const [loadingPosts, setLoadingPosts] = useState(false);
    const [loadingMore, setLoadingMore] = useState(false);

    // Create post states
    const [postText, setPostText] = useState('');
    const [postImage, setPostImage] = useState(null);
    const [postImagePreview, setPostImagePreview] = useState(null);
    const [isPrivate, setIsPrivate] = useState('0'); // '0' for public, '1' for private
    const [creatingPost, setCreatingPost] = useState(false);

    // Likes Modal states
    const [likesModalOpen, setLikesModalOpen] = useState(false);
    const [likesType, setLikesType] = useState('post'); // 'post' or 'comment'
    const [likesTargetId, setLikesTargetId] = useState(null);
    const [likesList, setLikesList] = useState([]);
    const [loadingLikes, setLoadingLikes] = useState(false);

    // Comments states (mapped by post ID)
    const [commentsMap, setCommentsMap] = useState({}); // postId -> array of comments
    const [commentsPagination, setCommentsPagination] = useState({}); // postId -> pagination info
    const [loadingComments, setLoadingComments] = useState({}); // postId -> boolean
    const [commentTextMap, setCommentTextMap] = useState({}); // postId -> string
    const [replyTextMap, setReplyTextMap] = useState({}); // commentId -> string
    const [activeReplyBox, setActiveReplyBox] = useState(null); // commentId

    // UI state
    const [profileDropOpen, setProfileDropOpen] = useState(false);
    const [timelineDropOpen, setTimelineDropOpen] = useState({}); // postId -> boolean

    const fileInputRef = useRef(null);
    const navigate = useNavigate();
    const currentUser = JSON.parse(localStorage.getItem('user')) || {};

    useEffect(() => {
        fetchPosts(1);
    }, []);

    // Close dropdowns on outside click
    useEffect(() => {
        const handleOutsideClick = () => {
            setProfileDropOpen(false);
            setTimelineDropOpen({});
        };
        window.addEventListener('click', handleOutsideClick);
        return () => window.removeEventListener('click', handleOutsideClick);
    }, []);

    const fetchPosts = async (pageNum, append = false) => {
        if (pageNum === 1) setLoadingPosts(true);
        else setLoadingMore(true);

        try {
            const response = await axios.get(`/api/feed?page=${pageNum}`);
            const data = response.data.data || [];

            if (append) {
                setPosts((prev) => [...prev, ...data]);
            } else {
                setPosts(data);
            }

            setPage(pageNum);
            setHasMore(response.data.next_page_url !== null);
        } catch (err) {
            console.error('Error fetching feed:', err);
        } finally {
            setLoadingPosts(false);
            setLoadingMore(false);
        }
    };

    const handleCreatePost = async (e) => {
        e.preventDefault();
        if (!postText.trim() && !postImage) return;

        setCreatingPost(true);
        const formData = new FormData();
        formData.append('text', postText);
        formData.append('is_private', isPrivate);
        if (postImage) {
            formData.append('image', postImage);
        }

        try {
            const response = await axios.post('/api/post', formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });
            const newPost = response.data;

            // Set initial fields for frontend UI
            newPost.comments_count = 0;
            newPost.likes_count = 0;
            newPost.is_liked = false;

            // Prepend new post
            setPosts((prev) => [newPost, ...prev]);

            // Reset form
            setPostText('');
            setPostImage(null);
            setPostImagePreview(null);
            setIsPrivate('0');
        } catch (err) {
            console.error('Error creating post:', err);
            alert('Failed to create post. Please try again.');
        } finally {
            setCreatingPost(false);
        }
    };

    const handleImageChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            setPostImage(file);
            setPostImagePreview(URL.createObjectURL(file));
        }
    };

    const handleLikePost = async (post) => {
        const targetIsLiked = post.is_liked;
        const targetId = post.id;

        // Optimistic UI update
        setPosts((prev) =>
            prev.map((p) => {
                if (p.id === targetId) {
                    return {
                        ...p,
                        is_liked: !targetIsLiked,
                        likes_count: targetIsLiked ? p.likes_count - 1 : p.likes_count + 1
                    };
                }
                return p;
            })
        );

        try {
            if (targetIsLiked) {
                await axios.delete(`/api/posts/${targetId}/like`);
            } else {
                await axios.post(`/api/posts/${targetId}/like`);
            }
        } catch (err) {
            console.error('Error liking/unliking post:', err);
            // Revert on error
            setPosts((prev) =>
                prev.map((p) => {
                    if (p.id === targetId) {
                        return {
                            ...p,
                            is_liked: targetIsLiked,
                            likes_count: targetIsLiked ? p.likes_count + 1 : p.likes_count - 1
                        };
                    }
                    return p;
                })
            );
        }
    };

    const handleLikeComment = async (postId, comment) => {
        const targetIsLiked = comment.is_liked;
        const targetId = comment.id;

        const updateLikesLocally = (list, id, isLiked) => {
            return list.map((c) => {
                if (c.id === id) {
                    return {
                        ...c,
                        is_liked: !isLiked,
                        likes_count: isLiked ? c.likes_count - 1 : c.likes_count + 1
                    };
                }
                if (c.replies && c.replies.length > 0) {
                    return {
                        ...c,
                        replies: updateLikesLocally(c.replies, id, isLiked)
                    };
                }
                return c;
            });
        };

        setCommentsMap((prev) => ({
            ...prev,
            [postId]: updateLikesLocally(prev[postId] || [], targetId, targetIsLiked)
        }));

        try {
            if (targetIsLiked) {
                await axios.delete(`/api/comments/${targetId}/like`);
            } else {
                await axios.post(`/api/comments/${targetId}/like`);
            }
        } catch (err) {
            console.error('Error liking/unliking comment:', err);
            // Revert on error
            setCommentsMap((prev) => ({
                ...prev,
                [postId]: updateLikesLocally(prev[postId] || [], targetId, !targetIsLiked)
            }));
        }
    };

    const loadComments = async (postId, pageNum = 1) => {
        setLoadingComments((prev) => ({ ...prev, [postId]: true }));
        try {
            const response = await axios.get(`/api/posts/${postId}/comments?page=${pageNum}`);
            const newComments = response.data.data || [];

            setCommentsMap((prev) => {
                const currentComments = prev[postId] || [];
                if (pageNum === 1) return { ...prev, [postId]: newComments };
                return { ...prev, [postId]: [...currentComments, ...newComments] };
            });

            setCommentsPagination((prev) => ({
                ...prev,
                [postId]: {
                    nextPageUrl: response.data.next_page_url,
                    currentPage: response.data.current_page
                }
            }));
        } catch (err) {
            console.error('Error loading comments:', err);
        } finally {
            setLoadingComments((prev) => ({ ...prev, [postId]: false }));
        }
    };

    const handleCreateComment = async (e, postId, parentId = null) => {
        e.preventDefault();
        const text = parentId ? replyTextMap[parentId] : commentTextMap[postId];
        if (!text || !text.trim()) return;

        try {
            const response = await axios.post(`/api/posts/${postId}/comments`, {
                text,
                parent_id: parentId
            });
            const newComment = response.data;
            newComment.likes_count = 0;
            newComment.is_liked = false;

            if (parentId) {
                // Add reply nestedly
                setCommentsMap((prev) => {
                    const postComments = prev[postId] || [];
                    const updated = postComments.map((c) => {
                        if (c.id === parentId) {
                            const currentReplies = c.replies || [];
                            return {
                                ...c,
                                replies: [newComment, ...currentReplies]
                            };
                        }
                        return c;
                    });
                    return { ...prev, [postId]: updated };
                });
                setReplyTextMap((prev) => ({ ...prev, [parentId]: '' }));
                setActiveReplyBox(null);
            } else {
                // Add top-level comment
                setCommentsMap((prev) => {
                    const postComments = prev[postId] || [];
                    return { ...prev, [postId]: [newComment, ...postComments] };
                });
                setCommentTextMap((prev) => ({ ...prev, [postId]: '' }));

                // Increment comment count on post
                setPosts((prev) =>
                    prev.map((p) => {
                        if (p.id === postId) {
                            return { ...p, comments_count: p.comments_count + 1 };
                        }
                        return p;
                    })
                );
            }
        } catch (err) {
            console.error('Error adding comment:', err);
            alert('Failed to add comment.');
        }
    };

    const handleDeleteComment = async (postId, commentId, isReply = false, parentId = null) => {
        if (!window.confirm('Are you sure you want to delete this comment?')) return;

        try {
            await axios.delete(`/api/comments/${commentId}`);

            setCommentsMap((prev) => {
                const postComments = prev[postId] || [];
                if (isReply && parentId) {
                    const updated = postComments.map((c) => {
                        if (c.id === parentId) {
                            return {
                                ...c,
                                replies: (c.replies || []).filter((r) => r.id !== commentId)
                            };
                        }
                        return c;
                    });
                    return { ...prev, [postId]: updated };
                } else {
                    return { ...prev, [postId]: postComments.filter((c) => c.id !== commentId) };
                }
            });

            // Decrement comment count on post if it was a top-level comment
            if (!isReply) {
                setPosts((prev) =>
                    prev.map((p) => {
                        if (p.id === postId) {
                            return { ...p, comments_count: Math.max(0, p.comments_count - 1) };
                        }
                        return p;
                    })
                );
            }
        } catch (err) {
            console.error('Error deleting comment:', err);
            alert('Failed to delete comment.');
        }
    };

    const showLikesList = async (type, id) => {
        setLikesType(type);
        setLikesTargetId(id);
        setLikesList([]);
        setLikesModalOpen(true);
        setLoadingLikes(true);

        try {
            const url = type === 'post' ? `/api/posts/${id}/likes` : `/api/comments/${id}/likes`;
            const response = await axios.get(url);
            setLikesList(response.data.data || []);
        } catch (err) {
            console.error('Error fetching likes details:', err);
        } finally {
            setLoadingLikes(false);
        }
    };

    const handleLogout = async () => {
        try {
            await axios.post('/api/logout');
        } catch (err) {
            console.error('Logout error on backend:', err);
        } finally {
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            delete axios.defaults.headers.common['Authorization'];
            navigate('/login');
        }
    };

    return (
        <div className="_layout _layout_main_wrapper">
            <div className="_main_layout">
                {/* Desktop Menu Start */}
                <nav className="navbar navbar-expand-lg navbar-light _header_nav _padd_t10">
                    <div className="container _custom_container">
                        <div className="_logo_wrap">
                            <Link className="navbar-brand" to="/feed">
                                <img src="/assets/images/logo.svg" alt="Image" className="_nav_logo" />
                            </Link>
                        </div>
                        <button className="navbar-toggler bg-light" type="button" data-bs-toggle="collapse" data-bs-target="#navbarSupportedContent" aria-controls="navbarSupportedContent" aria-expanded="false" aria-label="Toggle navigation"> <span className="navbar-toggler-icon"></span>
                        </button>
                        <div className="collapse navbar-collapse" id="navbarSupportedContent">
                            <div className="_header_form ms-auto">
                                <form className="_header_form_grp">
                                    <svg className="_header_form_svg" xmlns="http://www.w3.org/2000/svg" width="17" height="17" fill="none" viewBox="0 0 17 17">
                                        <circle cx="7" cy="7" r="6" stroke="#666" />
                                        <path stroke="#666" strokeLinecap="round" d="M16 16l-3-3" />
                                    </svg>
                                    <input className="form-control me-2 _inpt1" type="search" placeholder="input search text" aria-label="Search" />
                                </form>
                            </div>
                            <ul className="navbar-nav mb-2 mb-lg-0 _header_nav_list ms-auto _mar_r8">
                                <li className="nav-item _header_nav_item">
                                    <Link className="nav-link _header_nav_link_active _header_nav_link" to="/feed">
                                        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="21" fill="none" viewBox="0 0 18 21">
                                            <path className="_home_active" stroke="#000" strokeWidth="1.5" strokeOpacity=".6" d="M1 9.924c0-1.552 0-2.328.314-3.01.313-.682.902-1.187 2.08-2.196l1.143-.98C6.667 1.913 7.732 1 9 1c1.268 0 2.333.913 4.463 2.738l1.142.98c1.179 1.01 1.768 1.514 2.081 2.196.314.682.314 1.458.314 3.01v4.846c0 2.155 0 3.233-.67 3.902-.669.67-1.746.67-3.901.67H5.57c-2.155 0-3.232 0-3.902-.67C1 18.002 1 16.925 1 14.77V9.924z" />
                                            <path className="_home_active" stroke="#000" strokeOpacity=".6" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M11.857 19.341v-5.857a1 1 0 00-1-1H7.143a1 1 0 00-1 1v5.857" />
                                        </svg>
                                    </Link>
                                </li>
                            </ul>
                            <div className="_header_nav_profile">
                                <div className="_header_nav_profile_image">
                                    <img src="/assets/images/profile.png" alt="Image" className="_nav_profile_img" />
                                </div>
                                <div className="_header_nav_dropdown" onClick={(e) => { e.stopPropagation(); setProfileDropOpen(!profileDropOpen); }}>
                                    <p className="_header_nav_para">{currentUser.firstname} {currentUser.lastname}</p>
                                    <button className="_header_nav_dropdown_btn _dropdown_toggle" type="button">
                                        <svg xmlns="http://www.w3.org/2000/svg" width="10" height="6" fill="none" viewBox="0 0 10 6">
                                            <path fill="#112032" d="M5 5l.354.354L5 5.707l-.354-.353L5 5zm4.354-3.646l-4 4-.708-.708 4-4 .708.708zm-4.708 4l-4-4 .708-.708 4 4-.708.708z" />
                                        </svg>
                                    </button>
                                </div>
                                {/* profile dropdown */}
                                <div id="_prfoile_drop" className={`_nav_profile_dropdown _profile_dropdown ${profileDropOpen ? 'show' : ''}`} onClick={(e) => e.stopPropagation()}>
                                    <div className="_nav_profile_dropdown_info">
                                        <div className="_nav_profile_dropdown_image">
                                            <img src="/assets/images/profile.png" alt="Image" className="_nav_drop_img" />
                                        </div>
                                        <div className="_nav_profile_dropdown_info_txt">
                                            <h4 className="_nav_dropdown_title">{currentUser.firstname} {currentUser.lastname}</h4>
                                            <span className="_nav_drop_profile" style={{ fontSize: '12px', color: '#666' }}>{currentUser.email}</span>
                                        </div>
                                    </div>
                                    <hr />
                                    <ul className="_nav_dropdown_list">
                                        <li className="_nav_dropdown_list_item">
                                            <a href="#0" className="_nav_dropdown_link">
                                                <div className="_nav_drop_info">
                                                    <span>
                                                        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="19" fill="none" viewBox="0 0 18 19">
                                                            <path fill="#377DFF" d="M9.584 0c.671 0 1.315.267 1.783.74.468.473.721 1.112.7 1.709l.009.14a.985.985 0 00.136.395c.145.242.382.418.659.488.276.071.57.03.849-.13l.155-.078c1.165-.538 2.563-.11 3.21.991l.58.99a.695.695 0 01.04.081l.055.107c.519 1.089.15 2.385-.838 3.043l-.244.15a1.046 1.046 0 00-.313.339 1.042 1.042 0 00-.11.805c.074.272.255.504.53.66l.158.1c.478.328.823.812.973 1.367.17.626.08 1.292-.257 1.86l-.625 1.022-.094.144c-.735 1.038-2.16 1.355-3.248.738l-.129-.066a1.123 1.123 0 00-.412-.095 1.087 1.087 0 00-.766.31c-.204.2-.317.471-.316.786l-.008.163C11.956 18.022 10.88 19 9.584 19h-1.17c-1.373 0-2.486-1.093-2.484-2.398l-.008-.14a.994.994 0 00-.14-.401 1.066 1.066 0 00-.652-.493 1.12 1.12 0 00-.852.127l-.169.083a2.526 2.526 0 01-1.698.122 2.47 2.47 0 01-1.488-1.154l-.604-1.024-.08-.152a2.404 2.404 0 01.975-3.132l.1-.061c.292-.199.467-.527.467-.877 0-.381-.207-.733-.569-.94l-.147-.092a2.419 2.419 0 01-.724-3.236l.615-.993a2.503 2.503 0 013.366-.912l.126.066c.13.058.269.089.403.09a1.08 1.08 0 001.086-1.068l.008-.185c.049-.57.301-1.106.713-1.513A2.5 2.5 0 018.414 0h1.17zm0 1.375h-1.17c-.287 0-.562.113-.764.312-.179.177-.288.41-.308.628l-.012.29c-.098 1.262-1.172 2.253-2.486 2.253a2.475 2.475 0 01-1.013-.231l-.182-.095a1.1 1.1 0 00-1.488.407l-.616.993a1.05 1.05 0 00.296 1.392l.247.153A2.43 2.43 0 013.181 9.5c0 .802-.401 1.552-1.095 2.023l-.147.091c-.486.276-.674.873-.448 1.342l.053.102.597 1.01c.14.248.374.431.652.509.246.069.51.05.714-.04l.103-.05a2.506 2.506 0 011.882-.248 2.456 2.456 0 011.823 2.1l.02.335c.059.535.52.95 1.079.95h1.17c.566 0 1.036-.427 1.08-.95l.005-.104a2.412 2.412 0 01.726-1.732 2.508 2.508 0 011.779-.713c.331.009.658.082.992.23l.3.15c.469.202 1.026.054 1.309-.344l.068-.105.61-1a1.045 1.045 0 00-.288-1.383l-.257-.16a2.435 2.435 0 01-1.006-1.389 2.393 2.393 0 01.25-1.847c.181-.31.429-.575.752-.795l.152-.095c.485-.278.672-.875.448-1.346l-.067-.127-.012-.027-.554-.945a1.095 1.095 0 00-1.27-.487l-.105.041-.098.049a2.515 2.515 0 01-1.88.259 2.47 2.47 0 01-1.511-1.122 2.367 2.367 0 01-.325-.97l-.012-.24a1.056 1.056 0 00-.307-.774 1.096 1.096 0 00-.779-.323zm-.58 5.02c1.744 0 3.16 1.39 3.16 3.105s-1.416 3.105-3.16 3.105c-1.746 0-3.161-1.39-3.161-3.105s1.415-3.105 3.16-3.105zm0 1.376c-.973 0-1.761.774-1.761 1.729 0 .955.788 1.73 1.76 1.73s1.76-.775 1.76-1.73-.788-1.73-1.76-1.73z"/>
                                                        </svg>
                                                    </span>
                                                    Settings
                                                </div>
                                            </a>
                                        </li>
                                        <li className="_nav_dropdown_list_item" onClick={handleLogout} style={{ cursor: 'pointer' }}>
                                            <div className="_nav_dropdown_link">
                                                <div className="_nav_drop_info">
                                                    <span>
                                                        <svg xmlns="http://www.w3.org/2000/svg" width="19" height="19" fill="none" viewBox="0 0 19 19">
                                                            <path stroke="#377DFF" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M6.667 18H2.889A1.889 1.889 0 011 16.111V2.89A1.889 1.889 0 012.889 1h3.778M13.277 14.222L18 9.5l-4.723-4.722M18 9.5H6.667"/>
                                                        </svg>
                                                    </span>
                                                    Log Out
                                                </div>
                                            </div>
                                        </li>
                                    </ul>
                                </div>
                            </div>
                        </div>
                    </div>
                </nav>
                {/* Desktop Menu End */}

                {/* Mobile Header Menu Start */}
                <div className="_header_mobile_menu">
                    <div className="_header_mobile_menu_wrap">
                        <div className="container">
                            <div className="_header_mobile_menu_top_inner">
                                <div className="_header_mobile_menu_logo">
                                    <Link to="/feed" className="_mobile_logo_link">
                                        <img src="/assets/images/logo.svg" alt="Image" className="_nav_logo" />
                                    </Link>
                                </div>
                                <div className="_header_mobile_menu_right">
                                    <span className="_header_mobile_search" style={{ cursor: 'pointer' }}>
                                        <svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" fill="none" viewBox="0 0 17 17">
                                            <circle cx="7" cy="7" r="6" stroke="#666"/>
                                            <path stroke="#666" strokeLinecap="round" d="M16 16l-3-3"/>
                                        </svg>
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
                {/* Mobile Header Menu End */}

                <div className="container _custom_container">
                    <div className="_layout_inner_wrap">
                        <div className="row">
                            {/* Left Sidebar */}
                            <div className="col-xl-3 col-lg-3 col-md-12 col-sm-12">
                                <div className="_layout_left_sidebar_wrap">
                                    <div className="_layout_left_sidebar_inner">
                                        <div className="_left_inner_area_explore _padd_t24 _padd_b6 _padd_r24 _padd_l24 _b_radious6 _feed_inner_area">
                                            <h4 className="_left_inner_area_explore_title _title5 _mar_b24">Explore</h4>
                                            <ul className="_left_inner_area_explore_list">
                                                <li className="_left_inner_area_explore_item _explore_item">
                                                    <a href="#0" className="_left_inner_area_explore_link">
                                                        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="none" viewBox="0 0 20 20">
                                                            <path fill="#666" d="M10 0c5.523 0 10 4.477 10 10s-4.477 10-10 10S0 15.523 0 10 4.477 0 10 0zm0 1.395a8.605 8.605 0 100 17.21 8.605 8.605 0 000-17.21zm-1.233 4.65l.104.01c.188.028.443.113.668.203 1.026.398 3.033 1.746 3.8 2.563l.223.239.08.092a1.16 1.16 0 01.025 1.405c-.04.053-.086.105-.19.215l-.269.28c-.812.794-2.57 1.971-3.569 2.391-.277.117-.675.25-.865.253a1.167 1.167 0 01-1.07-.629c-.053-.104-.12-.353-.171-.586l-.051-.262c-.093-.57-.143-1.437-.142-2.347l.001-.288c.01-.858.063-1.64.157-2.147.037-.207.12-.563.167-.678.104-.25.291-.45.523-.575a1.15 1.15 0 01.58-.14zm.14 1.467l-.027.126-.034.198c-.07.483-.112 1.233-.111 2.036l.001.279c.009.737.053 1.414.123 1.841l.048.235.192-.07c.883-.372 2.636-1.56 3.23-2.2l.08-.087-.212-.218c-.711-.682-2.38-1.79-3.167-2.095l-.124-.045z" />
                                                        </svg>Learning</a> <span className="_left_inner_area_explore_link_txt">New</span>
                                                </li>
                                                <li className="_left_inner_area_explore_item">
                                                    <a href="#0" className="_left_inner_area_explore_link">
                                                        <svg xmlns="http://www.w3.org/2000/svg" width="22" height="24" fill="none" viewBox="0 0 22 24">
                                                            <path fill="#666" d="M14.96 2c3.101 0 5.159 2.417 5.159 5.893v8.214c0 3.476-2.058 5.893-5.16 5.893H6.989c-3.101 0-5.159-2.417-5.159-5.893V7.893C1.83 4.42 3.892 2 6.988 2h7.972zm0 1.395H6.988c-2.37 0-3.883 1.774-3.883 4.498v8.214c0 2.727 1.507 4.498 3.883 4.498h7.972c2.375 0 3.883-1.77 3.883-4.498V7.893c0-2.727-1.508-4.498-3.883-4.498zM7.036 9.63c.323 0 .59.263.633.604l.005.094v6.382c0 .385-.285.697-.638.697-.323 0-.59-.262-.632-.603l-.006-.094v-6.382c0-.385.286-.697.638-.697zm3.97-3.053c.323 0 .59.262.632.603l.006.095v9.435c0 .385-.285.697-.638.697-.323 0-.59-.262-.632-.603l-.006-.094V7.274c0-.386.286-.698.638-.698zm3.905 6.426c.323 0 .59.262.632.603l.006.094v3.01c0 .385-.285.697-.638.697-.323 0-.59-.262-.632-.603l-.006-.094v-3.01c0-.385.286-.697.638-.697z" />
                                                        </svg>Insights</a>
                                                </li>
                                                <li className="_left_inner_area_explore_item">
                                                    <a href="#0" className="_left_inner_area_explore_link">
                                                        <svg xmlns="http://www.w3.org/2000/svg" width="22" height="24" fill="none" viewBox="0 0 22 24">
                                                            <path fill="#666" d="M9.032 14.456l.297.002c4.404.041 6.907 1.03 6.907 3.678 0 2.586-2.383 3.573-6.615 3.654l-.589.005c-4.588 0-7.203-.972-7.203-3.68 0-2.704 2.604-3.659 7.203-3.659zm0 1.5l-.308.002c-3.645.038-5.523.764-5.523 2.157 0 1.44 1.99 2.18 5.831 2.18 3.847 0 5.832-.728 5.832-2.159 0-1.44-1.99-2.18-5.832-2.18zm8.53-8.037c.347 0 .634.282.679.648l.006.102v1.255h1.185c.38 0 .686.336.686.75 0 .38-.258.694-.593.743l-.093.007h-1.185v1.255c0 .414-.307.75-.686.75-.347 0-.634-.282-.68-.648l-.005-.102-.001-1.255h-1.183c-.379 0-.686-.336-.686-.75 0-.38.258-.694.593-.743l.093-.007h1.183V8.669c0-.414.308-.75.686-.75zM9.031 2c2.698 0 4.864 2.369 4.864 5.319 0 2.95-2.166 5.318-4.864 5.318-2.697 0-4.863-2.369-4.863-5.318C4.17 4.368 6.335 2 9.032 2zm0 1.5c-1.94 0-3.491 1.697-3.491 3.819 0 2.12 1.552 3.818 3.491 3.818 1.94 0 3.492-1.697 3.492-3.818 0-2.122-1.551-3.818-3.492-3.818z" />
                                                        </svg>Find friends</a>
                                                </li>
                                            </ul>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            {/* Left Sidebar End */}

                            {/* Middle Feed Column */}
                            <div className="col-xl-6 col-lg-6 col-md-12 col-sm-12">
                                <div className="_layout_middle_wrap">
                                    <div className="_layout_middle_inner">

                                        {/* Post Creation Box */}
                                        <div className="_feed_inner_text_area _b_radious6 _padd_b24 _padd_t24 _padd_r24 _padd_l24 _mar_b16">
                                            <form onSubmit={handleCreatePost}>
                                                <div className="_feed_inner_text_area_box">
                                                    <div className="_feed_inner_text_area_box_image">
                                                        <img src="/assets/images/profile.png" alt="Image" className="_txt_img" />
                                                    </div>
                                                    <div className="form-floating _feed_inner_text_area_box_form">
                                                        <textarea
                                                            className="form-control _textarea"
                                                            placeholder="Write something ..."
                                                            id="createPostTextArea"
                                                            value={postText}
                                                            onChange={(e) => setPostText(e.target.value)}
                                                        ></textarea>
                                                        <label className="_feed_textarea_label" htmlFor="createPostTextArea">Write something ...</label>
                                                    </div>
                                                </div>

                                                {postImagePreview && (
                                                    <div className="position-relative my-3 text-center border rounded p-2" style={{ backgroundColor: 'rgba(0,0,0,0.03)' }}>
                                                        <img src={postImagePreview} alt="Upload Preview" style={{ maxHeight: '200px', maxWidth: '100%', objectFit: 'contain' }} />
                                                        <button
                                                            type="button"
                                                            className="btn btn-danger btn-sm position-absolute top-0 end-0 m-2 rounded-circle"
                                                            style={{ width: '30px', height: '30px', padding: '0' }}
                                                            onClick={() => { setPostImage(null); setPostImagePreview(null); }}
                                                        >
                                                            &times;
                                                        </button>
                                                    </div>
                                                )}

                                                <div className="_feed_inner_text_area_bottom mt-3 d-flex align-items-center justify-content-between flex-wrap gap-2">
                                                    <div className="_feed_inner_text_area_item d-flex align-items-center gap-3">
                                                        <div className="_feed_inner_text_area_bottom_photo _feed_common">
                                                            <input
                                                                type="file"
                                                                ref={fileInputRef}
                                                                style={{ display: 'none' }}
                                                                accept="image/*"
                                                                onChange={handleImageChange}
                                                            />
                                                            <button
                                                                type="button"
                                                                className="_feed_inner_text_area_bottom_photo_link border-0 bg-transparent p-0"
                                                                onClick={() => fileInputRef.current.click()}
                                                            >
                                                                <span className="_feed_inner_text_area_bottom_photo_iamge _mar_img">
                                                                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="none" viewBox="0 0 20 20">
                                                                        <path fill="#666" d="M13.916 0c3.109 0 5.18 2.429 5.18 5.914v8.17c0 3.486-2.072 5.916-5.18 5.916H5.999C2.89 20 .827 17.572.827 14.085v-8.17C.827 2.43 2.897 0 6 0h7.917zm0 1.504H5.999c-2.321 0-3.799 1.735-3.799 4.41v8.17c0 2.68 1.472 4.412 3.799 4.412h7.917c2.328 0 3.807-1.734 3.807-4.411v-8.17c0-2.678-1.478-4.411-3.807-4.411zm.65 8.68l.12.125 1.9 2.147a.803.803 0 01-.016 1.063.642.642 0 01-.894.058l-.076-.074-1.9-2.148a.806.806 0 00-1.205-.028l-.074.087-2.04 2.717c-.722.963-2.02 1.066-2.86.26l-.111-.116-.814-.91a.562.562 0 00-.793-.07l-.075.073-1.4 1.617a.645.645 0 01-.97.029.805.805 0 01-.09-.977l.064-.086 1.4-1.617c.736-.852 1.95-.897 2.734-.137l.114.12.81.905a.587.587 0 00.861.033l.07-.078 2.04-2.718c.81-1.08 2.27-1.19 3.205-.275zM6.831 4.64c1.265 0 2.292 1.125 2.292 2.51 0 1.386-1.027 2.511-2.292 2.511S4.54 8.537 4.54 7.152c0-1.386 1.026-2.51 2.291-2.51zm0 1.504c-.507 0-.918.451-.918 1.007 0 .555.411 1.006.918 1.006.507 0 .919-.451.919-1.006 0-.556-.412-1.007-.919-1.007z"/>
                                                                    </svg>
                                                                </span>
                                                                Photo
                                                            </button>
                                                        </div>

                                                        {/* Privacy Selector */}
                                                        <div className="d-flex align-items-center">
                                                            <select
                                                                className="form-select form-select-sm border bg-light text-secondary rounded"
                                                                style={{ width: 'auto', cursor: 'pointer' }}
                                                                value={isPrivate}
                                                                onChange={(e) => setIsPrivate(e.target.value)}
                                                            >
                                                                <option value="0">🌐 Public</option>
                                                                <option value="1">🔒 Private</option>
                                                            </select>
                                                        </div>
                                                    </div>

                                                    <div className="_feed_inner_text_area_btn">
                                                        <button type="submit" className="_feed_inner_text_area_btn_link border-0" disabled={creatingPost}>
                                                            <svg className="_mar_img" xmlns="http://www.w3.org/2000/svg" width="14" height="13" fill="none" viewBox="0 0 14 13">
                                                                <path fill="#fff" fillRule="evenodd" d="M6.37 7.879l2.438 3.955a.335.335 0 00.34.162c.068-.01.23-.05.289-.247l3.049-10.297a.348.348 0 00-.09-.35.341.341 0 00-.34-.088L1.75 4.03a.34.34 0 00-.247.289.343.343 0 00.16.347L5.666 7.17 9.2 3.597a.5.5 0 01.712.703L6.37 7.88zM9.097 13c-.464 0-.89-.236-1.14-.641L5.372 8.165l-4.237-2.65a1.336 1.336 0 01-.622-1.331c.074-.536.441-.96.957-1.112L11.774.054a1.347 1.347 0 011.67 1.682l-3.05 10.296A1.332 1.332 0 019.098 13z" clipRule="evenodd" />
                                                            </svg>
                                                            <span>{creatingPost ? 'Posting...' : 'Post'}</span>
                                                        </button>
                                                    </div>
                                                </div>
                                            </form>
                                        </div>

                                        {/* Posts List */}
                                        {loadingPosts ? (
                                            <div className="text-center py-5">
                                                <div className="spinner-border text-primary" role="status">
                                                    <span className="visually-hidden">Loading...</span>
                                                </div>
                                            </div>
                                        ) : posts.length === 0 ? (
                                            <div className="text-center py-5 _feed_inner_area _b_radious6 _feed_inner_timeline_post_area mb-3">
                                                <p className="text-secondary my-0">No posts in feed. Create one above!</p>
                                            </div>
                                        ) : (
                                            posts.map((post) => {
                                                const showComments = commentsMap[post.id] !== undefined;
                                                const postComments = commentsMap[post.id] || [];
                                                const pagination = commentsPagination[post.id] || {};
                                                const isPostDropdownOpen = timelineDropOpen[post.id] || false;

                                                return (
                                                    <div key={post.id} className="_feed_inner_timeline_post_area _b_radious6 _padd_b24 _padd_t24 _mar_b16">
                                                        <div className="_feed_inner_timeline_content _padd_r24 _padd_l24">
                                                            <div className="_feed_inner_timeline_post_top">
                                                                <div className="_feed_inner_timeline_post_box">
                                                                    <div className="_feed_inner_timeline_post_box_image">
                                                                        <img src="/assets/images/profile.png" alt="Avatar" className="_post_img" />
                                                                    </div>
                                                                    <div className="_feed_inner_timeline_post_box_txt">
                                                                        <h4 className="_feed_inner_timeline_post_box_title">
                                                                            {post.user ? `${post.user.firstname} ${post.user.lastname}` : 'Anonymous'}
                                                                        </h4>
                                                                        <p className="_feed_inner_timeline_post_box_para">
                                                                            {new Date(post.created_at).toLocaleDateString()} . <span>{post.is_private ? '🔒 Private' : '🌐 Public'}</span>
                                                                        </p>
                                                                    </div>
                                                                </div>
                                                                <div className="_feed_inner_timeline_post_box_dropdown" onClick={(e) => { e.stopPropagation(); setTimelineDropOpen({ [post.id]: !isPostDropdownOpen }); }}>
                                                                    <div className="_feed_timeline_post_dropdown">
                                                                        <button type="button" className="_feed_timeline_post_dropdown_link border-0 bg-transparent">
                                                                            <svg xmlns="http://www.w3.org/2000/svg" width="4" height="17" fill="none" viewBox="0 0 4 17">
                                                                                <circle cx="2" cy="2" r="2" fill="#C4C4C4" />
                                                                                <circle cx="2" cy="8" r="2" fill="#C4C4C4" />
                                                                                <circle cx="2" cy="15" r="2" fill="#C4C4C4" />
                                                                            </svg>
                                                                        </button>
                                                                    </div>

                                                                    <div className={`_feed_timeline_dropdown _timeline_dropdown ${isPostDropdownOpen ? 'show' : ''}`} onClick={(e) => e.stopPropagation()}>
                                                                        <ul className="_feed_timeline_dropdown_list">
                                                                            <li className="_feed_timeline_dropdown_item">
                                                                                <span className="_feed_timeline_dropdown_link" style={{ cursor: 'pointer' }}>
                                                                                    <span>
                                                                                        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" fill="none" viewBox="0 0 18 18">
                                                                                            <path stroke="#1890FF" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.2" d="M14.25 15.75L9 12l-5.25 3.75v-12a1.5 1.5 0 011.5-1.5h7.5a1.5 1.5 0 011.5 1.5v12z"/>
                                                                                        </svg>
                                                                                    </span>
                                                                                    Save Post
                                                                                </span>
                                                                            </li>
                                                                        </ul>
                                                                    </div>
                                                                </div>
                                                            </div>

                                                            {post.text && (
                                                                <p className="_feed_inner_timeline_post_box_para" style={{ color: 'var(--text-color, #112032)', fontSize: '15px', marginTop: '15px', whiteSpace: 'pre-wrap' }}>
                                                                    {post.text}
                                                                </p>
                                                            )}

                                                            {post.image_url && (
                                                                <div className="_feed_inner_timeline_image mt-3">
                                                                    <img src={post.image_url} alt="Post Attachment" className="_time_img img-fluid rounded" style={{ maxHeight: '400px', width: '100%', objectFit: 'cover' }} />
                                                                </div>
                                                            )}
                                                        </div>

                                                        {/* Total Reacts */}
                                                        <div className="_feed_inner_timeline_total_reacts _padd_r24 _padd_l24 _mar_b26 mt-3">
                                                            <div className="_feed_inner_timeline_total_reacts_txt" onClick={() => showLikesList('post', post.id)} style={{ cursor: 'pointer' }}>
                                                                {/*<img src="/assets/images/react_img1.png" alt="Like" className="_react_img1" />*/}
                                                                <p className="_feed_inner_timeline_total_reacts_para1">{post.likes_count} Likes</p>
                                                            </div>
                                                            <div className="_feed_inner_timeline_total_reacts_txt">
                                                                <p className="_feed_inner_timeline_total_reacts_para1" onClick={() => { if (!showComments) { loadComments(post.id); } else { setCommentsMap((prev) => { const clone = { ...prev }; delete clone[post.id]; return clone; }); } }} style={{ cursor: 'pointer' }}>
                                                                    <span>{post.comments_count}</span> Comment
                                                                </p>
                                                            </div>
                                                        </div>

                                                        {/* Reaction buttons bar */}
                                                        <div className="_feed_inner_timeline_reaction">
                                                            <button
                                                                className={`_feed_inner_timeline_reaction_emoji _feed_reaction border-0 bg-transparent ${post.is_liked ? '_feed_reaction_active' : ''}`}
                                                                onClick={() => handleLikePost(post)}
                                                            >
                                                                <span className="_feed_inner_timeline_reaction_link">
                                                                    <span>
                                                                        {/*<svg xmlns="http://www.w3.org/2000/svg" width="19" height="19" fill={post.is_liked ? '#377DFF' : 'none'} stroke={post.is_liked ? '#377DFF' : '#000'} viewBox="0 0 24 24" strokeWidth="1.5">*/}
                                                                        {/*    <path strokeLinecap="round" strokeLinejoin="round" d="M6.633 10.25c.896 0 1.7-.33 2.318-.874l1.248-1.11a.75.75 0 1 1 1.005 1.112l-1.248 1.11a4.25 4.25 0 1 1-6.647-5.346.75.75 0 1 1 1.037.954l-1.037-.954A2.75 2.75 0 0 0 6.633 10.25zM12 21a9.003 9.003 0 0 0 8.354-5.646 9 9 0 0 0-.135-6.708l-1.248 1.11a.75.75 0 1 1-1.005-1.112l1.248-1.11a9 9 0 1 0-15.568 7.82.75.75 0 1 1-1.06-1.06 10.5 10.5 0 1 1 18.06-8.91l-.105-.124z" />*/}
                                                                        {/*    <path d="M7.5 15h9a3 3 0 0 0 3-3V9a3 3 0 0 0-3-3H9a3 3 0 0 0-3 3v3a3 3 0 0 0 3 3z" />*/}
                                                                        {/*</svg>*/}
                                                                        <svg width="19" height="19" viewBox="0 0 24 24" fill={post.is_liked ? '#377DFF' : 'none'} xmlns="http://www.w3.org/2000/svg">
    <path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3" stroke={post.is_liked ? '#377DFF' : '#000'} stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>
                                                                        Like
                                                                    </span>
                                                                </span>
                                                            </button>
                                                            <button
                                                                className="_feed_inner_timeline_reaction_comment _feed_reaction border-0 bg-transparent"
                                                                onClick={() => { if (!showComments) loadComments(post.id); }}
                                                            >
                                                                <span className="_feed_inner_timeline_reaction_link">
                                                                    <span>
                                                                        <svg className="_reaction_svg" xmlns="http://www.w3.org/2000/svg" width="21" height="21" fill="none" viewBox="0 0 21 21">
                                                                            <path stroke="#000" d="M1 10.5c0-.464 0-.696.009-.893A9 9 0 019.607 1.01C9.804 1 10.036 1 10.5 1v0c.464 0 .696 0 .893.009a9 9 0 018.598 8.598c.009.197.009.429.009.893v6.046c0 1.36 0 2.041-.317 2.535a2 2 0 01-.602.602c-.494.317-1.174.317-2.535.317H10.5c-.464 0-.696 0-.893-.009a9 9 0 01-8.598-8.598C1 11.196 1 10.964 1 10.5v0z"/>
                                                                            <path stroke="#000" strokeLinecap="round" strokeLinejoin="round" d="M6.938 9.313h7.125M10.5 14.063h3.563"/>
                                                                        </svg>
                                                                        Comment
                                                                    </span>
                                                                </span>
                                                            </button>
                                                        </div>

                                                        {/* Comments Section */}
                                                        {showComments && (
                                                            <div className="px-4 mt-3">

                                                                {/* Comment Form */}
                                                                <div className="_feed_inner_comment_box mb-3">
                                                                    <form className="_feed_inner_comment_box_form" onSubmit={(e) => handleCreateComment(e, post.id)}>
                                                                        <div className="_feed_inner_comment_box_content">
                                                                            <div className="_feed_inner_comment_box_content_image">
                                                                                <img src="/assets/images/profile.png" alt="" className="_comment_img" />
                                                                            </div>
                                                                            <div className="_feed_inner_comment_box_content_txt">
                                                                                <textarea
                                                                                    className="form-control _comment_textarea"
                                                                                    placeholder="Write a comment"
                                                                                    rows="1"
                                                                                    value={commentTextMap[post.id] || ''}
                                                                                    onChange={(e) => setCommentTextMap({ ...commentTextMap, [post.id]: e.target.value })}
                                                                                ></textarea>
                                                                            </div>
                                                                        </div>
                                                                        <div className="_feed_inner_comment_box_icon">
                                                                            <button type="submit" className="btn btn-sm btn-primary rounded-circle border-0 text-white" style={{ width: '32px', height: '32px', padding: '0', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                                                                &rarr;
                                                                            </button>
                                                                        </div>
                                                                    </form>
                                                                </div>

                                                                {/* Comments Loader */}
                                                                {loadingComments[post.id] && postComments.length === 0 ? (
                                                                    <div className="text-center py-2">
                                                                        <div className="spinner-border spinner-border-sm text-primary" role="status"></div>
                                                                    </div>
                                                                ) : null}

                                                                {/* Comments List */}
                                                                <div className="_timline_comment_main">
                                                                    {pagination.nextPageUrl && (
                                                                        <div className="_previous_comment mb-3">
                                                                            <button
                                                                                type="button"
                                                                                className="_previous_comment_txt border-0 bg-transparent"
                                                                                onClick={() => loadComments(post.id, pagination.currentPage + 1)}
                                                                                disabled={loadingComments[post.id]}
                                                                            >
                                                                                {loadingComments[post.id] ? 'Loading...' : 'View older comments'}
                                                                            </button>
                                                                        </div>
                                                                    )}

                                                                    {postComments.map((comment) => {
                                                                        const isUserComment = comment.user_id === currentUser.id;
                                                                        return (
                                                                            <div key={comment.id} className="_comment_main d-flex flex-column mb-3 p-3 rounded" style={{ backgroundColor: 'rgba(0,0,0,0.02)' }}>
                                                                                <div className="d-flex w-100">
                                                                                    <div className="_comment_image me-2">
                                                                                        <img src="/assets/images/profile.png" alt="Avatar" className="_comment_img1" />
                                                                                    </div>
                                                                                    <div className="_comment_area flex-grow-1">
                                                                                        <div className="_comment_details p-2 bg-light rounded position-relative">
                                                                                            <div className="_comment_details_top d-flex justify-content-between">
                                                                                                <div className="_comment_name">
                                                                                                    <h4 className="_comment_name_title text-dark font-weight-bold" style={{ fontSize: '13px', margin: '0 20px 0 0' }}>
                                                                                                        {comment.user ? `${comment.user.firstname} ${comment.user.lastname}` : 'Anonymous'}
                                                                                                    </h4>
                                                                                                </div>
                                                                                                {isUserComment && (
                                                                                                    <button
                                                                                                        type="button"
                                                                                                        className="btn btn-sm btn-link text-danger border-0 p-0 position-absolute top-0 end-0 m-2"
                                                                                                        style={{ textDecoration: 'none', fontSize: '12px' }}
                                                                                                        onClick={() => handleDeleteComment(post.id, comment.id)}
                                                                                                    >
                                                                                                        Delete
                                                                                                    </button>
                                                                                                )}
                                                                                            </div>
                                                                                            <div className="_comment_status mt-1">
                                                                                                <p className="_comment_status_text text-secondary my-0" style={{ fontSize: '13px', whiteSpace: 'pre-wrap' }}>
                                                                                                    {comment.text}
                                                                                                </p>
                                                                                            </div>

                                                                                            <div className="_total_reactions mt-2 d-flex align-items-center gap-1" onClick={() => showLikesList('comment', comment.id)} style={{ cursor: 'pointer' }}>
                                                                                                <span className="_reaction_like">
                                                                                                    <img src="/assets/images/react_img1.png" alt="Like" style={{ width: '12px', height: '12px' }} />
                                                                                                </span>
                                                                                                <span className="_total text-secondary" style={{ fontSize: '11px' }}>{comment.likes_count || 0}</span>
                                                                                            </div>
                                                                                        </div>

                                                                                        <div className="_comment_reply mt-1">
                                                                                            <div className="_comment_reply_num">
                                                                                                <ul className="_comment_reply_list d-flex gap-2 list-unstyled text-secondary my-0" style={{ fontSize: '11px', paddingLeft: '5px' }}>
                                                                                                    <li style={{ cursor: 'pointer', color: comment.is_liked ? '#377DFF' : 'inherit' }} onClick={() => handleLikeComment(post.id, comment)}>
                                                                                                        {comment.is_liked ? 'Liked' : 'Like'}
                                                                                                    </li>
                                                                                                    <li style={{ cursor: 'pointer' }} onClick={() => setActiveReplyBox(activeReplyBox === comment.id ? null : comment.id)}>
                                                                                                        Reply
                                                                                                    </li>
                                                                                                    <li>{new Date(comment.created_at).toLocaleDateString()}</li>
                                                                                                </ul>
                                                                                            </div>
                                                                                        </div>
                                                                                    </div>
                                                                                </div>

                                                                                {/* Nested Replies Section */}
                                                                                <div className="ps-5 mt-2">
                                                                                    {comment.replies && comment.replies.map((reply) => {
                                                                                        const isUserReply = reply.user_id === currentUser.id;
                                                                                        return (
                                                                                            <div key={reply.id} className="_comment_main d-flex mb-2 p-2 rounded" style={{ backgroundColor: 'rgba(0,0,0,0.01)' }}>
                                                                                                <div className="_comment_image me-2">
                                                                                                    <img src="/assets/images/profile.png" alt="Avatar" className="_comment_img1" style={{ width: '24px', height: '24px' }} />
                                                                                                </div>
                                                                                                <div className="_comment_area flex-grow-1 position-relative">
                                                                                                    <div className="_comment_details p-2 bg-light rounded">
                                                                                                        <div className="_comment_details_top d-flex justify-content-between">
                                                                                                            <div className="_comment_name">
                                                                                                                <h4 className="_comment_name_title text-dark font-weight-bold" style={{ fontSize: '12px', margin: '0' }}>
                                                                                                                    {reply.user ? `${reply.user.firstname} ${reply.user.lastname}` : 'Anonymous'}
                                                                                                                </h4>
                                                                                                            </div>
                                                                                                            {isUserReply && (
                                                                                                                <button
                                                                                                                    type="button"
                                                                                                                    className="btn btn-sm btn-link text-danger border-0 p-0 position-absolute top-0 end-0 m-2"
                                                                                                                    style={{ textDecoration: 'none', fontSize: '11px' }}
                                                                                                                    onClick={() => handleDeleteComment(post.id, reply.id, true, comment.id)}
                                                                                                                >
                                                                                                                    Delete
                                                                                                                </button>
                                                                                                            )}
                                                                                                        </div>
                                                                                                        <div className="_comment_status mt-1">
                                                                                                            <p className="_comment_status_text text-secondary my-0" style={{ fontSize: '12px', whiteSpace: 'pre-wrap' }}>
                                                                                                                {reply.text}
                                                                                                            </p>
                                                                                                        </div>
                                                                                                        <div className="_total_reactions mt-2 d-flex align-items-center gap-1" onClick={() => showLikesList('comment', reply.id)} style={{ cursor: 'pointer' }}>
                                                                                                            <span className="_reaction_like">
                                                                                                                <img src="/assets/images/react_img1.png" alt="Like" style={{ width: '10px', height: '10px' }} />
                                                                                                            </span>
                                                                                                            <span className="_total text-secondary" style={{ fontSize: '10px' }}>{reply.likes_count || 0}</span>
                                                                                                        </div>
                                                                                                    </div>
                                                                                                    <div className="_comment_reply mt-1">
                                                                                                        <div className="_comment_reply_num">
                                                                                                            <ul className="_comment_reply_list d-flex gap-2 list-unstyled text-secondary my-0" style={{ fontSize: '10px', paddingLeft: '5px' }}>
                                                                                                                <li style={{ cursor: 'pointer', color: reply.is_liked ? '#377DFF' : 'inherit' }} onClick={() => handleLikeComment(post.id, reply)}>
                                                                                                                    {reply.is_liked ? 'Liked' : 'Like'}
                                                                                                                </li>
                                                                                                                <li>{new Date(reply.created_at).toLocaleDateString()}</li>
                                                                                                            </ul>
                                                                                                        </div>
                                                                                                    </div>
                                                                                                </div>
                                                                                            </div>
                                                                                        );
                                                                                    })}

                                                                                    {/* Reply Input Box */}
                                                                                    {activeReplyBox === comment.id && (
                                                                                        <div className="_feed_inner_comment_box mt-2">
                                                                                            <form className="_feed_inner_comment_box_form" onSubmit={(e) => handleCreateComment(e, post.id, comment.id)}>
                                                                                                <div className="_feed_inner_comment_box_content">
                                                                                                    <div className="_feed_inner_comment_box_content_image">
                                                                                                        <img src="/assets/images/profile.png" alt="" className="_comment_img" style={{ width: '24px', height: '24px' }} />
                                                                                                    </div>
                                                                                                    <div className="_feed_inner_comment_box_content_txt">
                                                                                                        <textarea
                                                                                                            className="form-control _comment_textarea"
                                                                                                            placeholder="Write a reply..."
                                                                                                            rows="1"
                                                                                                            value={replyTextMap[comment.id] || ''}
                                                                                                            onChange={(e) => setReplyTextMap({ ...replyTextMap, [comment.id]: e.target.value })}
                                                                                                        ></textarea>
                                                                                                    </div>
                                                                                                </div>
                                                                                                <div className="_feed_inner_comment_box_icon">
                                                                                                    <button type="submit" className="btn btn-sm btn-primary rounded-circle border-0 text-white" style={{ width: '28px', height: '28px', padding: '0', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                                                                                        &rarr;
                                                                                                    </button>
                                                                                                </div>
                                                                                            </form>
                                                                                        </div>
                                                                                    )}
                                                                                </div>
                                                                            </div>
                                                                        );
                                                                    })}
                                                                </div>
                                                            </div>
                                                        )}
                                                    </div>
                                                );
                                            })
                                        )}

                                        {/* Load More Feed Button */}
                                        {hasMore && (
                                            <div className="text-center _mar_t20 _mar_b40">
                                                <button
                                                    type="button"
                                                    className="btn btn-primary _btn1"
                                                    onClick={() => fetchPosts(page + 1, true)}
                                                    disabled={loadingMore}
                                                >
                                                    {loadingMore ? 'Loading...' : 'Load More Posts'}
                                                </button>
                                            </div>
                                        )}

                                    </div>
                                </div>
                            </div>
                            {/* Middle Feed Column End */}

                            {/* Right Sidebar */}
                            <div className="col-xl-3 col-lg-3 col-md-12 col-sm-12">
                                <div className="_layout_right_sidebar_wrap">
                                    <div className="_layout_right_sidebar_inner">
                                        <div className="_right_inner_area_info _padd_t24 _padd_b24 _padd_r24 _padd_l24 _b_radious6 _feed_inner_area">
                                            <div className="_right_inner_area_info_content _mar_b24">
                                                <h4 className="_right_inner_area_info_content_title _title5">You Might Like</h4>
                                            </div>
                                            <hr className="_underline" />
                                            <div className="_right_inner_area_info_ppl">
                                                <div className="_right_inner_area_info_box">
                                                    <div className="_right_inner_area_info_box_image">
                                                        <img src="/assets/images/Avatar.png" alt="Avatar" className="_ppl_img" />
                                                    </div>
                                                    <div className="_right_inner_area_info_box_txt">
                                                        <h4 className="_right_inner_area_info_box_title">Radovan SkillArena</h4>
                                                        <p className="_right_inner_area_info_box_para">Founder & CEO at Trophy</p>
                                                    </div>
                                                </div>
                                                <div className="_right_info_btn_grp">
                                                    <button type="button" className="_right_info_btn_link">Ignore</button>
                                                    <button type="button" className="_right_info_btn_link _right_info_btn_link_active">Follow</button>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            {/* Right Sidebar End */}
                        </div>
                    </div>
                </div>
            </div>

            {/* Likes Overlay Modal */}
            {likesModalOpen && (
                <div className="modal show d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(0, 0, 0, 0.5)', zIndex: 1050 }}>
                    <div className="modal-dialog modal-dialog-centered modal-sm">
                        <div className="modal-content border-0 _feed_inner_area" style={{ borderRadius: '6px' }}>
                            <div className="modal-header d-flex justify-content-between align-items-center p-3 border-bottom">
                                <h5 className="modal-title _title5 my-0">Liked By</h5>
                                <button type="button" className="btn-close border-0 bg-transparent fs-4" style={{ cursor: 'pointer', color: 'var(--text-color, #112032)' }} onClick={() => setLikesModalOpen(false)}></button>
                            </div>
                            <div className="modal-body p-3" style={{ maxHeight: '300px', overflowY: 'auto' }}>
                                {loadingLikes ? (
                                    <div className="text-center py-3">
                                        <div className="spinner-border spinner-border-sm text-primary" role="status"></div>
                                    </div>
                                ) : likesList.length === 0 ? (
                                    <p className="text-secondary text-center my-0">No likes yet.</p>
                                ) : (
                                    <ul className="list-unstyled my-0">
                                        {likesList.map((like) => {
                                            const user = like.user || {};
                                            return (
                                                <li key={like.id} className="d-flex align-items-center mb-3">
                                                    <img
                                                        src="/assets/images/profile.png"
                                                        alt="User"
                                                        className="rounded-circle me-3"
                                                        style={{ width: '32px', height: '32px', objectFit: 'cover' }}
                                                    />
                                                    <div>
                                                        <h6 className="my-0 font-weight-bold" style={{ fontSize: '13px', color: 'var(--text-color, #112032)' }}>
                                                            {user.firstname} {user.lastname}
                                                        </h6>
                                                        <p className="text-secondary my-0" style={{ fontSize: '11px' }}>
                                                            {user.email}
                                                        </p>
                                                    </div>
                                                </li>
                                            );
                                        })}
                                    </ul>
                                )}
                            </div>
                            <div className="modal-footer p-2 border-top d-flex justify-content-end">
                                <button type="button" className="btn btn-secondary btn-sm rounded" style={{ fontSize: '12px' }} onClick={() => setLikesModalOpen(false)}>Close</button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Feed;
