<?php

namespace App\Http\Controllers;

use App\Models\Comment;
use App\Models\Post;
use Illuminate\Http\Request;

class CommentController extends Controller
{
    public function store(Request $request, Post $post)
    {
        $validated = $request->validate([
            'text' => ['required', 'string'],
            'parent_id' => ['nullable', 'exists:comments,id'],
        ]);

        if (!empty($validated['parent_id'])) {
            $parentComment = Comment::findOrFail($validated['parent_id']);

            if ($parentComment->post_id !== $post->id) {
                return response()->json([
                    'message' => 'Invalid parent comment.'
                ], 422);
            }
        }

        $comment = Comment::create([
            'post_id' => $post->id,
            'user_id' => auth()->id(),
            'parent_id' => $validated['parent_id'] ?? null,
            'text' => $validated['text'],
        ]);

        $comment->load([
            'user',
            'replies',
        ]);

        return response()->json($comment, 201);
    }

    public function index(Post $post)
    {
        $comments = $post->comments()
            ->withCount('likes')
            ->withExists([
                'likes as is_liked' => function ($query) {
                    $query->where('user_id', auth()->id());
                }
            ])
            ->paginate(15);

        return response()->json($comments);
    }

    public function destroy(Comment $comment)
    {
        if ($comment->user_id !== auth()->id()) {
            return response()->json([
                'message' => 'Unauthorized.'
            ], 403);
        }

        $comment->delete();

        return response()->json([
            'message' => 'Comment deleted successfully.'
        ]);
    }
}
