<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Post;
use Illuminate\Http\Request;

class PostController extends Controller
{
    public function index(Request $request)
    {
        $authUserId = auth()->id();

        $posts = Post::with('user')
            ->withCount([
                'comments',
                'likes',
            ])
            ->withExists([
                'likes as is_liked' => function ($query) {
                    $query->where('user_id', auth()->id());
                }
            ])
            ->where(function ($query) use ($authUserId) {
                $query->where('is_private', false);

                if ($authUserId) {
                    $query->orWhere('user_id', $authUserId);
                }
            })
            ->latest()
            ->paginate(15);

        return response()->json($posts);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'text' => ['nullable', 'string'],
            'image' => ['nullable', 'image', 'mimes:jpeg,png,jpg,gif,webp', 'max:5120'],
            'is_private' => ['nullable', 'boolean'],
        ]);

        // Ensure at least text or image exists
        if (
            empty($validated['text']) &&
            !$request->hasFile('image')
        ) {
            return response()->json([
                'message' => 'Either text or image is required.',
                'errors' => [
                    'content' => ['Either text or image is required.']
                ]
            ], 422);
        }

        $imagePath = null;
        if($request->hasFile('image') && $request->file('image')->isValid()) {
            $file = $request->file('image');
            $fileName = time().'_'.$file->getClientOriginalName();
            $file->move(public_path('storage/posts'), $fileName);
            $imagePath = 'storage/posts/'.$fileName;
        }

        $post = Post::create([
            'user_id' => auth()->id(),
            'text' => $validated['text'] ?? null,
            'image_path' => $imagePath,
            'is_private' => $validated['is_private'] ?? false,
        ]);

        $post->load('user');

        return response()->json($post, 201);
    }
}
