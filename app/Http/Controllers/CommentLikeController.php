<?php

namespace App\Http\Controllers;

use App\Models\Comment;
use Illuminate\Http\Request;

class CommentLikeController extends Controller
{
    public function like(Comment $comment)
    {
        $user = auth()->user();

        $alreadyLiked = $comment->likes()
            ->where('user_id', $user->id)
            ->exists();

        if ($alreadyLiked) {
            return response()->json([
                'message' => 'Already liked.'
            ], 422);
        }

        $comment->likes()->create([
            'user_id' => $user->id,
        ]);

        return response()->json([
            'message' => 'Liked successfully.'
        ]);
    }

    public function unlike(Comment $comment)
    {
        $comment->likes()
            ->where('user_id', auth()->id())
            ->delete();

        return response()->json([
            'message' => 'Unliked successfully.'
        ]);
    }

    public function likes(Comment $comment)
    {
        $likes = $comment->likes()
            ->with('user')
            ->latest()
            ->paginate(20);

        return response()->json($likes);
    }
}
