<?php

namespace App\Http\Controllers;

use App\Models\Post;
use Illuminate\Http\Request;

class PostLikeController extends Controller
{
    public function like(Post $post)
    {
        $user = auth()->user();

        $alreadyLiked = $post->likes()
            ->where('user_id', $user->id)
            ->exists();

        if ($alreadyLiked) {
            return response()->json([
                'message' => 'Post already liked.'
            ], 422);
        }

        $post->likes()->create([
            'user_id' => $user->id,
        ]);

        return response()->json([
            'message' => 'Post liked successfully.'
        ]);
    }

    public function unlike(Post $post)
    {
        $post->likes()
            ->where('user_id', auth()->id())
            ->delete();

        return response()->json([
            'message' => 'Post unliked successfully.'
        ]);
    }


    public function likes(Post $post)
    {
        $likes = $post->likes()
            ->with('user')
            ->latest()
            ->paginate(20);

        return response()->json($likes);
    }
}
